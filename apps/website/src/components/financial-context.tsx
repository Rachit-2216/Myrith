"use client";
import { createContext, useContext, useState } from "react";
type FinancialState = {
  budget: number;
  setBudget: (value: number) => void;
  linked: boolean;
  setLinked: (value: boolean) => void;
  resolved: boolean;
  setResolved: (value: boolean) => void;
};
const FinancialContext = createContext<FinancialState | null>(null);
export function FinancialProvider({ children }: { children: React.ReactNode }) {
  const [budget, setBudget] = useState(300000);
  const [linked, setLinked] = useState(false);
  const [resolved, setResolved] = useState(false);
  return (
    <FinancialContext.Provider
      value={{ budget, setBudget, linked, setLinked, resolved, setResolved }}
    >
      {children}
    </FinancialContext.Provider>
  );
}
export function useFinances() {
  const state = useContext(FinancialContext);
  if (!state) throw new Error("FinancialProvider is required");
  return state;
}
