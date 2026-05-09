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
};

const organizationsData: Organization[] = [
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

const getDefaultPlan = (org: string): "free" | "basic" | "pro" => {
  return organizationsData.find(o => o.name === org)?.plan || "free";
};

const getOrgData = (org: string) => {
  return organizationsData.find(o => o.name === org) || organizationsData[0];
};

export function OrgProvider({ children }: { children: React.ReactNode }) {
  const [selectedOrg, setSelectedOrgState] = useState("Company A");
  const [currentPlan, setCurrentPlan] = useState<"free" | "basic" | "pro">("free");
  const [currentOrgData, setCurrentOrgData] = useState(getOrgData("Company A"));

  useEffect(() => {
    const savedOrg = localStorage.getItem("org");
    const savedPlan = localStorage.getItem("plan") as "free" | "basic" | "pro" | null;
    const org = savedOrg || "Company A";
    const plan = savedPlan || getDefaultPlan(org);

    setSelectedOrgState(org);
    setCurrentPlan(plan);
    setCurrentOrgData(getOrgData(org));

    localStorage.setItem("org", org);
    localStorage.setItem("plan", plan);
  }, []);

  const setSelectedOrg = (org: string) => {
    const plan = getDefaultPlan(org);
    setSelectedOrgState(org);
    setCurrentPlan(plan);
    setCurrentOrgData(getOrgData(org));
    localStorage.setItem("org", org);
    localStorage.setItem("plan", plan);
  };

  return (
    <OrgContext.Provider value={{ selectedOrg, setSelectedOrg, currentPlan, organizations: organizationsData, currentOrgData }}>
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