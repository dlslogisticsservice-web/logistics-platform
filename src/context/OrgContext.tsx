'use client';

import { createContext, useContext, useState, useEffect } from "react";

type Organization = {
  id: string;
  name: string;
  plan: "free" | "basic" | "pro";
  region: string;
  defaultCountry: string;
  currency: string;
};

type OrgType = {
  selectedOrg: string;
  setSelectedOrg: (org: string) => void;
  currentPlan: "free" | "basic" | "pro";
  organizations: Organization[];
  currentOrgData: Organization;
  organizationStatusMessage: string | null;
};

const organizationsFallback: Organization[] = [
  {
    id: "company-a",
    name: "Company A",
    plan: "free",
    region: "Egypt",
    defaultCountry: "Egypt",
    currency: "EGP"
  },
  {
    id: "company-b",
    name: "Company B",
    plan: "basic",
    region: "Saudi Arabia",
    defaultCountry: "Saudi Arabia",
    currency: "SAR"
  }
];

const OrgContext = createContext<OrgType | null>(null);

const normalizePlan = (value: unknown): "free" | "basic" | "pro" => {
  const raw = String(value || "").toLowerCase();
  if (raw === "pro") return "pro";
  if (raw === "basic") return "basic";
  return "free";
};

const mapApiOrganization = (item: any): Organization | null => {
  const name = String(item?.name || item?.companyName || "").trim();
  if (!name) {
    return null;
  }

  return {
    id: String(item?.id || item?.organizationId || name),
    name,
    plan: normalizePlan(item?.plan || item?.subscriptionPlan),
    region: String(item?.region || item?.country || "Unknown"),
    defaultCountry: String(item?.defaultCountry || item?.country || "Unknown"),
    currency: String(item?.currency || "EGP"),
  };
};

const getDefaultPlan = (org: string, orgs: Organization[]): "free" | "basic" | "pro" => {
  return orgs.find(o => o.name === org)?.plan || "free";
};

const getOrgData = (org: string, orgs: Organization[]) => {
  return orgs.find(o => o.name === org) || orgs[0];
};

export function OrgProvider({ children }: { children: React.ReactNode }) {
  const [organizations, setOrganizations] = useState<Organization[]>(organizationsFallback);
  const [selectedOrg, setSelectedOrgState] = useState(organizationsFallback[0].name);
  const [currentPlan, setCurrentPlan] = useState<"free" | "basic" | "pro">("free");
  const [currentOrgData, setCurrentOrgData] = useState(getOrgData(organizationsFallback[0].name, organizationsFallback));
  const [organizationStatusMessage, setOrganizationStatusMessage] = useState<string | null>(null);

  const resolveOrganizations = async () => {
    try {
      const response = await fetch('/api/tenant/bootstrap', { cache: 'no-store' });
      if (response.ok) {
        const payload = await response.json();
        const mapped = mapApiOrganization(payload?.data);
        if (mapped) {
          return {
            organizations: [mapped],
            statusMessage: null,
          };
        }
      }
    } catch {
      // fall through to the admin tenant list and then static fallback
    }

    try {
      const response = await fetch('/api/admin/tenants', { cache: 'no-store' });
      if (response.ok) {
        const payload = await response.json();
        const rows = Array.isArray(payload?.data) ? payload.data : [];
        const mapped = rows.map(mapApiOrganization).filter(Boolean) as Organization[];
        if (mapped.length > 0) {
          return {
            organizations: mapped,
            statusMessage: null,
          };
        }
      }
    } catch {
      // static fallback below
    }

    return {
      organizations: organizationsFallback,
      statusMessage: 'Using fallback organization list.',
    };
  };

  useEffect(() => {
    const init = async () => {
      const resolved = await resolveOrganizations();
      const nextOrganizations = resolved.organizations.length > 0 ? resolved.organizations : organizationsFallback;
      const savedOrg = localStorage.getItem("org") || "";
      const savedPlan = normalizePlan(localStorage.getItem("plan"));

      const hasSavedOrg = nextOrganizations.some((org) => org.name === savedOrg);
      const nextSelectedOrg = hasSavedOrg ? savedOrg : nextOrganizations[0].name;
      const nextPlan = hasSavedOrg ? savedPlan : getDefaultPlan(nextSelectedOrg, nextOrganizations);
      const nextOrgData = getOrgData(nextSelectedOrg, nextOrganizations);

      setOrganizations(nextOrganizations);
      setSelectedOrgState(nextSelectedOrg);
      setCurrentPlan(nextPlan);
      setCurrentOrgData(nextOrgData);
      setOrganizationStatusMessage(
        hasSavedOrg
          ? resolved.statusMessage
          : (savedOrg ? 'Selected organization is invalid. Reverted to active organization.' : resolved.statusMessage)
      );

      localStorage.setItem("org", nextSelectedOrg);
      localStorage.setItem("plan", nextPlan);
    };

    void init();
  }, []);

  const setSelectedOrg = (org: string) => {
    const exists = organizations.some((item) => item.name === org);
    const nextOrg = exists ? org : organizations[0]?.name || organizationsFallback[0].name;
    const plan = getDefaultPlan(nextOrg, organizations);
    setSelectedOrgState(nextOrg);
    setCurrentPlan(plan);
    setCurrentOrgData(getOrgData(nextOrg, organizations));
    setOrganizationStatusMessage(exists ? null : 'Selected organization is invalid. Reverted to active organization.');
    localStorage.setItem("org", nextOrg);
    localStorage.setItem("plan", plan);
  };

  return (
    <OrgContext.Provider value={{ selectedOrg, setSelectedOrg, currentPlan, organizations, currentOrgData, organizationStatusMessage }}>
      {children}
    </OrgContext.Provider>
  );
}

export function useOrg() {
  const context = useContext(OrgContext);

  if (!context) {
    throw new Error("useOrg must be used inside OrgProvider");
  }

  return context;
}