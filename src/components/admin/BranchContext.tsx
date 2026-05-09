'use client';

import React, { createContext, useContext, useState, useEffect } from 'react';

type Branch = { id: string; name: string };

type BranchContextType = {
  branches: Branch[];
  selectedBranch: string;
  setSelectedBranch: (id: string) => void;
  fetchBranches: () => void;
  userProfile: any;
};

const BranchContext = createContext<BranchContextType>({
  branches: [],
  selectedBranch: 'global',
  setSelectedBranch: () => {},
  fetchBranches: () => {},
  userProfile: null
});

export const useBranchContext = () => useContext(BranchContext);

export const BranchProvider = ({ children }: { children: React.ReactNode }) => {
  const [branches, setBranches] = useState<Branch[]>([]);
  const [selectedBranch, setSelectedBranch] = useState<string>('global');
  const [userProfile, setUserProfile] = useState<any>(null);

  const fetchBranches = async () => {
    try {
      const res = await fetch('/api/admin/branches');
      const data = await res.json();
      if (data.success) {
        setBranches(data.data);
      }
    } catch (err) {
      console.error(err);
    }
  };

  const fetchUserContext = async () => {
    try {
      const res = await fetch('/api/auth/me');
      const data = await res.json();
      if (data.success) {
        setUserProfile(data.data);
      }
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    fetchUserContext();
    fetchBranches();
  }, []);

  return (
    <BranchContext.Provider value={{ branches, selectedBranch, setSelectedBranch, fetchBranches, userProfile }}>
      {children}
    </BranchContext.Provider>
  );
};
