/*
 * Copyright 2009-2026 C3 AI (www.c3.ai). All Rights Reserved.
 * Confidential and Proprietary C3 Materials.
 */

import { Boxes, BrainCircuit, ClipboardList, House } from "lucide-react";

import { NavigationItem } from "@/types/navigation";

/**
 * Left navigation of AssetCare. `path` must match a `<Route>` in App.tsx.
 * Training step 5 adds "Parts Insights" here.
 */
export const navigationConfig: NavigationItem[] = [
  {
    id: "dashboard",
    path: "/",
    icon: House,
    iconActive: House,
    label: "Dashboard",
    tooltip: "Risk and maintenance overview",
  },
  {
    id: "assets",
    path: "/assets",
    icon: Boxes,
    iconActive: Boxes,
    label: "Assets",
    tooltip: "Systems and equipment",
  },
  {
    id: "work-orders",
    path: "/work-orders",
    icon: ClipboardList,
    iconActive: ClipboardList,
    label: "Work Orders",
    tooltip: "Maintenance work orders",
  },
  {
    id: "model",
    path: "/model",
    icon: BrainCircuit,
    iconActive: BrainCircuit,
    label: "Model",
    tooltip: "Asset risk model",
  },
];

export const addNavigationItem = (item: NavigationItem) => {
  navigationConfig.push(item);
};

export const removeNavigationItem = (id: string) => {
  const index = navigationConfig.findIndex((item) => item.id === id);
  if (index > -1) {
    navigationConfig.splice(index, 1);
  }
};

export const updateNavigationBadge = (id: string, badge?: number) => {
  const item = navigationConfig.find((item) => item.id === id);
  if (item) {
    item.badge = badge;
  }
};
