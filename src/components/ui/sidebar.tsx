"use client"

// شادزن سایدبار — پیاده‌سازی به siblingها جدا شده است (فقط-جابه‌جایی، بدون تغییر رفتار):
//   sidebar.context.tsx  ثابت‌ها، کانتکست، useSidebar و SidebarProvider
//   sidebar.view.tsx     پوستهٔ اصلی و اجزای ساختاری
//   sidebar.menu.tsx     اجزای منو
// همهٔ خروجی‌های قبلی همین‌جا با همان نام‌ها صادر می‌شوند.

export {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupAction,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarInput,
  SidebarInset,
  SidebarRail,
  SidebarSeparator,
  SidebarTrigger,
} from "./sidebar.view"

export {
  SidebarMenu,
  SidebarMenuAction,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSkeleton,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
} from "./sidebar.menu"

export { SidebarProvider, useSidebar } from "./sidebar.context"
