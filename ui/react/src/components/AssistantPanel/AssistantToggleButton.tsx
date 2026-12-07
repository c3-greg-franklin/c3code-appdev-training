/*
 * Copyright 2009-2026 C3 AI (www.c3.ai). All Rights Reserved.
 * Confidential and Proprietary C3 Materials.
 * This material, including without limitation any software, is the confidential trade secret and proprietary
 * information of C3 and its licensors. Reproduction, use and/or distribution of this material in any form is
 * strictly prohibited except as set forth in a written license agreement with C3 and/or its authorized distributors.
 * This material may be covered by one or more patents or pending patent applications.
 */

import React from 'react';
import { Sparkles } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { useAssistantPanel } from './AssistantPanelContext';

/** Top-bar button that opens and closes the {@link AssistantPanel}. */
export function AssistantToggleButton() {
  const { isOpen, toggle } = useAssistantPanel();
  return (
    <Button
      size="sm"
      variant={isOpen ? 'soft' : 'outline'}
      appearance="accent"
      leadingIcon={<Sparkles className="size-4" />}
      aria-pressed={isOpen}
      onClick={toggle}
    >
      Assistant
    </Button>
  );
}
