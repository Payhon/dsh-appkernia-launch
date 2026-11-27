import * as React from 'react'
import { AppKerniaLaunchWorkbench } from './Workbench.js'

const PANEL_KEY = 'appkernia-launch'

function SidebarIcon({ size = 18 }: { size?: number }): React.ReactElement {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M12 3L19.5 19H15.8L14.2 15.2H9.8L8.2 19H4.5L12 3Z" />
      <path d="M9.8 15.2L12 9.5L14.2 15.2" />
      <path d="M6 21C9.5 19.6 14.5 19.6 18 21" />
    </svg>
  )
}

export const inject = ['slots']

export function apply(ctx: {
  slots: {
    inject(slotName: string, fn: () => unknown): void
    register(spec: Record<string, unknown>, component: React.ComponentType<any>): unknown
  }
}): void {
  ctx.slots.inject('main', () =>
    ctx.slots.register(
      {
        name: 'main',
        key: PANEL_KEY,
      },
      AppKerniaLaunchWorkbench,
    ),
  )

  ctx.slots.inject('sidebar.panellist', () =>
    ctx.slots.register(
      {
        name: 'sidebar.panellist',
        id: PANEL_KEY,
        order: 6,
        label: () => 'AppKernia Launch',
      },
      SidebarIcon,
    ),
  )
}
