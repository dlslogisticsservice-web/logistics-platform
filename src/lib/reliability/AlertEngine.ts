import prisma from '@/lib/prisma';

/**
 * AlertEngine: Hardened with Incident Management.
 * Aggregates alerts into single traceable Incidents.
 */
export class AlertEngine {
  private static RELIABILITY_THRESHOLD = 95.0;
  private static QUEUE_LAG_THRESHOLD = 1000;
  private static ALERT_COOLDOWN_MINS = 10;

  static async evaluateSystemHealth() {
    const now = new Date();
    const windowStart = new Date(now.getTime() - 15 * 60000);

    const eventStats = await prisma.integrationEvent.groupBy({
      by: ['status'],
      where: { createdAt: { gte: windowStart } },
      _count: true
    });

    const reliabilityMap = Object.fromEntries(eventStats.map(s => [s.status, s._count]));
    const totalEvents = eventStats.reduce((acc, s) => acc + s._count, 0);
    const successRate = totalEvents > 0 ? ((reliabilityMap['COMPLETED'] || 0) / totalEvents) * 100 : 100;
    const pendingCount = reliabilityMap['PENDING'] || 0;

    // Reliability Check
    if (successRate < this.RELIABILITY_THRESHOLD) {
      await this.manageIncident('RELIABILITY', 'CRITICAL', `${successRate.toFixed(1)}%`, {
        impact: `Low reliability in the last 15m.`
      });
    } else {
      await this.resolveIncident('RELIABILITY');
    }

    // Queue Lag Check
    if (pendingCount > this.QUEUE_LAG_THRESHOLD) {
      await this.manageIncident('QUEUE_LAG', 'WARNING', pendingCount.toString(), {
        details: `Queue backlog detected.`
      });
    } else {
      await this.resolveIncident('QUEUE_LAG');
    }
  }

  /**
   * manageIncident: Creates a new incident or attaches an alert to an existing one.
   */
  private static async manageIncident(type: string, severity: string, value: string, metadata: any) {
    const cooldownPeriod = new Date(Date.now() - this.ALERT_COOLDOWN_MINS * 60000);

    // 1. Find or create active Incident
    let incident = await prisma.incident.findFirst({
      where: { type, status: 'INVESTIGATING' }
    });

    if (!incident) {
      incident = await prisma.incident.create({
        data: {
          type,
          severity,
          status: 'INVESTIGATING',
          impact: metadata.impact || 'System performance degradation'
        }
      });
      console.log(`[Watchdog] NEW INCIDENT CREATED: ${incident.id}`);
    }

    // 2. Check for recent alert to prevent spamming
    const recentAlert = await prisma.systemAlert.findFirst({
      where: {
        type,
        incidentId: incident.id,
        createdAt: { gte: cooldownPeriod }
      }
    });

    if (recentAlert) return;

    // 3. Trigger new alert linked to this incident
    const alert = await prisma.systemAlert.create({
      data: {
        type,
        severity,
        status: 'ACTIVE',
        value,
        metadata,
        incidentId: incident.id
      }
    });

    await this.notifySlack(alert, incident);
  }

  /**
   * resolveIncident: Marks the incident and all its alerts as resolved.
   */
  private static async resolveIncident(type: string) {
    const activeIncident = await prisma.incident.findFirst({
      where: { type, status: 'INVESTIGATING' }
    });

    if (!activeIncident) return;

    await prisma.$transaction([
      prisma.incident.update({
        where: { id: activeIncident.id },
        data: { status: 'RESOLVED', resolvedAt: new Date() }
      }),
      prisma.systemAlert.updateMany({
        where: { incidentId: activeIncident.id, status: 'ACTIVE' },
        data: { status: 'RESOLVED', resolvedAt: new Date() }
      })
    ]);

    console.log(`[Watchdog] Incident ${activeIncident.id} RESOLVED.`);
    await this.notifySlack({ type, status: 'RESOLVED' }, activeIncident);
  }

  private static async notifySlack(alert: any, incident: any) {
    const webhookUrl = process.env.N8N_WEBHOOK_URL || "http://localhost:5678/webhook/slack-alert";
    
    const payload = {
      title: alert.status === 'RESOLVED' 
        ? `✅ RESOLVED: ${incident.type} Incident` 
        : `🚨 ${incident.severity} INCIDENT: ${incident.type}`,
      incidentId: incident.id,
      status: alert.status,
      duration: alert.status === 'RESOLVED' 
        ? `${Math.floor((Date.now() - new Date(incident.startedAt).getTime()) / 60000)} mins`
        : 'Ongoing',
      link: '/admin/metrics'
    };

    try {
      await fetch(webhookUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
    } catch (err) {
      console.error("[Watchdog] Slack notification failed", err);
    }
  }
}
