/*
 * Copyright 2009-2025 C3 AI (www.c3.ai). All Rights Reserved.
 * Confidential and Proprietary C3 Materials.
 * This material, including without limitation any software, is the confidential trade secret and proprietary
 * information of C3 and its licensors. Reproduction, use and/or distribution of this material in any form is
 * strictly prohibited except as set forth in a written license agreement with C3 and/or its authorized distributors.
 * This material may be covered by one or more patents or pending patent applications.
 */

import React from 'react';
import ReactDOM from 'react-dom/client';
import { HashRouter } from 'react-router';
import { QueryClientProvider } from '@tanstack/react-query';

import { TooltipProvider } from '@/components/ui/tooltip';
import { Toaster } from '@/components/ui/sonner';
import { queryClient } from '@/clientProvider';
import { AssistantPanelProvider } from '@/components/AssistantPanel/AssistantPanelContext';
import { AssistantPanel } from '@/components/AssistantPanel/AssistantPanel';
import App from './App';
// i18next instance the embedded Agentix chat reads its `chat` / `common` / `connect` namespaces from.
import './i18n';
import './globals.css';

/*
 * Provider tree required by the embedded Agentix chat (QueryClient, Tooltip, Toaster) wraps the whole page. The app
 * keeps its HashRouter; the assistant panel sits beside it with its own router (see AssistantPanel).
 */
ReactDOM.createRoot(document.getElementById('root') as HTMLElement).render(
  <React.StrictMode>
    <QueryClientProvider client={queryClient}>
      <TooltipProvider delayDuration={300}>
        <AssistantPanelProvider>
          <div className="flex h-screen w-full overflow-hidden">
            <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
              <HashRouter>
                <App />
              </HashRouter>
            </div>
            <AssistantPanel />
          </div>
          <Toaster />
        </AssistantPanelProvider>
      </TooltipProvider>
    </QueryClientProvider>
  </React.StrictMode>
);
