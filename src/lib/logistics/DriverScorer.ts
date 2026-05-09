/**
 * DriverScorer: The intelligence layer for Route Assignment.
 * Calculates a penalty-based score where LOWER = BETTER.
 */

export interface ScoringInput {
  distanceKm: number;
  activeRoutesCount: number;
  rejectionCount: number;
  rating: number; // 1-5 scale
  isHighPriorityRoute: boolean;
}

export class DriverScorer {
  // Configurable weights for the scoring formula
  private static WEIGHTS = {
    DISTANCE: 0.8,      // 0.8 penalty per KM
    LOAD: 15.0,         // 15 penalty per active route
    REJECTION: 5.0,     // 5 penalty per recent rejection
    RATING_BONUS: 10.0, // 10 bonus (score reduction) per rating point
  };

  /**
   * calculateScore: The core formula.
   * Logic: Distance is important, but a reliable driver (Rating) who is empty (Load) 
   * should win even if they are slightly further away.
   */
  static calculateScore(input: ScoringInput): number {
    const distancePenalty = input.distanceKm * this.WEIGHTS.DISTANCE;
    const loadPenalty = input.activeRoutesCount * this.WEIGHTS.LOAD;
    const rejectionPenalty = input.rejectionCount * this.WEIGHTS.REJECTION;
    
    // Rating acts as a "Bonus" that reduces the total penalty score
    const ratingBonus = input.rating * this.WEIGHTS.RATING_BONUS;

    let finalScore = distancePenalty + loadPenalty + rejectionPenalty - ratingBonus;

    // Optional: Boost score for high priority routes if driver is exceptional
    if (input.isHighPriorityRoute && input.rating >= 4.8) {
      finalScore -= 20;
    }

    return parseFloat(finalScore.toFixed(2));
  }

  /**
   * rankDrivers: Takes a list of candidates and a destination, returns sorted rankings.
   */
  static rankDrivers(
    drivers: any[], 
    routeTarget: { lat: number; lng: number },
    isPriority: boolean = false
  ) {
    const rankings = drivers.map(driver => {
      const distance = this.getHaversineDistance(
        driver.latitude || 0, 
        driver.longitude || 0, 
        routeTarget.lat, 
        routeTarget.lng
      );

      const score = this.calculateScore({
        distanceKm: distance,
        activeRoutesCount: driver._count?.routes || 0,
        rejectionCount: 0, // Placeholder: fetch from redis/history in production
        rating: driver.rating || 4.0, // Fallback to 4.0
        isHighPriorityRoute: isPriority
      });

      return {
        driverId: driver.id,
        name: driver.name,
        score,
        metrics: {
          distance,
          load: driver._count?.routes || 0,
          rating: driver.rating || 4.0
        }
      };
    });

    // Sort by score ASC (Lower is Better)
    return rankings.sort((a, b) => a.score - b.score);
  }

  /**
   * getHaversineDistance: Accurate KM distance between two coordinates.
   */
  private static getHaversineDistance(lat1: number, lon1: number, lat2: number, lon2: number): number {
    if (!lat1 || !lon1 || !lat2 || !lon2) return 50; // High penalty for unknown location
    
    const R = 6371; // Radius of Earth in KM
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLon = (lon2 - lon1) * Math.PI / 180;
    
    const a = 
      Math.sin(dLat/2) * Math.sin(dLat/2) +
      Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * 
      Math.sin(dLon/2) * Math.sin(dLon/2);
      
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
    return R * c;
  }
}
