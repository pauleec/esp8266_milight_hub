"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import { CRYSTAL_DOCK_BAR_CLS } from "@/lib/house-org-sync";

type NavId = string;

export interface NavItem {
  title: string;
  id: NavId;
}

interface SidebarPillNavProps extends React.HTMLAttributes<HTMLElement> {
  items: NavItem[];
  defaultActiveId?: NavId;
  onTabChange?: (id: NavId) => void;
}

export type NavChildProps<T extends NavId> =
  React.HTMLAttributes<HTMLElement> & {
    navId: T;
  };

export function SidebarPillNav<T extends NavId>({
  className,
  items,
  defaultActiveId,
  onTabChange,
  children,
}: React.PropsWithChildren<SidebarPillNavProps>) {
  const [activeId, setActiveId] = React.useState<NavId>(
    defaultActiveId || items[0]?.id || ""
  );

  React.useEffect(() => {
    if (defaultActiveId) setActiveId(defaultActiveId);
    else if (items[0]?.id && !defaultActiveId) setActiveId((prev) => prev || items[0].id);
  }, [defaultActiveId, items]);

  const childrenArray = React.Children.toArray(children);

  return (
    <div className="w-full flex flex-col gap-3 lg:flex-row lg:space-x-8 lg:gap-0">
      <div className="relative lg:w-52 shrink-0">
        <nav
          className={cn(
            "flex items-center gap-1.5 overflow-x-auto no-scrollbar py-1.5 px-2 pr-8 rounded-2xl lg:rounded-none lg:bg-transparent lg:backdrop-blur-none lg:border-0 lg:shadow-none lg:flex-col lg:items-stretch lg:overflow-visible lg:p-0",
            CRYSTAL_DOCK_BAR_CLS,
            className
          )}
        >
          {items.map((item) => {
            const active = activeId === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveId(item.id);
                  onTabChange?.(item.id);
                }}
                className={cn(
                  "px-3 py-1.5 lg:py-2 rounded-xl text-xs sm:text-sm font-bold whitespace-nowrap text-left transition cursor-pointer shrink-0",
                  active
                    ? "bg-slate-900 text-white dark:bg-white dark:text-slate-950 shadow-xs lg:bg-muted lg:text-foreground lg:dark:bg-muted lg:dark:text-foreground"
                    : "text-slate-600 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-slate-800/60"
                )}
              >
                {item.title}
              </button>
            );
          })}
        </nav>
        <div
          aria-hidden="true"
          data-settings-tab-scroll-cue="1"
          className="pointer-events-none lg:hidden absolute right-0 top-0 bottom-0 w-10 bg-gradient-to-l from-white via-white/85 dark:from-slate-950 dark:via-slate-950/85 to-transparent rounded-r-2xl flex items-center justify-end pr-1.5 text-slate-600 dark:text-slate-300 text-sm font-black"
        >
          ›
        </div>
      </div>
      <div className="flex-1 min-w-0">
        {childrenArray.find(
          (child) =>
            React.isValidElement(child) &&
            (child as React.ReactElement<NavChildProps<T>>).props.navId ===
              activeId
        )}
      </div>
    </div>
  );
}
