import { Component } from "@angular/core";
import { NavigationEnd, Router } from "@angular/router";
import { filter } from "rxjs";

import { AuthService } from "./services/auth/auth";
import {
  ADMIN_CATALOG_LINKS,
  ADMIN_STANDALONE_LINKS,
} from "./constants/admin_menu";
import { VIEW_ACCESS } from "./constants/view_access";

interface TabItem {
  href: string;
  tab: string;
  icon: string;
  label: string;
  roles: readonly string[];
}

const TABS: TabItem[] = [
  {
    href: "tabs/workorders/list",
    tab: "workorders/list",
    icon: "hammer-outline",
    label: "Órdenes",
    roles: VIEW_ACCESS.workorders.list,
  },
  {
    href: "tabs/appointments/list",
    tab: "appointments/list",
    icon: "calendar-outline",
    label: "Citas",
    roles: VIEW_ACCESS.appointments.list,
  },
  {
    href: "tabs/vehicles/list",
    tab: "vehicles/list",
    icon: "car-sport-outline",
    label: "Vehículos",
    roles: VIEW_ACCESS.vehicles.list,
  },
  {
    href: "tabs/payment/list",
    tab: "payment/list",
    icon: "card-outline",
    label: "Pagos",
    roles: VIEW_ACCESS.payment.list,
  },
  {
    href: "tabs/profile",
    tab: "profile",
    icon: "person-circle-outline",
    label: "Perfil",
    roles: VIEW_ACCESS.profile.detail,
  },
];

// ==========================================
// MENÚ DESPLEGABLE EXCLUSIVO DEL ADMINISTRATOR
// Contiene únicamente: Catálogos, Diagnóstico,
// Evidencias. Las pestañas principales no se
// duplican aquí. Los permisos reales de
// Directus siguen protegiendo cada operación.
// ==========================================

@Component({
  selector: "app-root",
  templateUrl: "app.component.html",
  styleUrls: ["app.component.scss", "./tabs/tabs.page.scss"],
  standalone: false,
})
export class AppComponent {
  catalogLinks = ADMIN_CATALOG_LINKS;
  standaloneLinks = ADMIN_STANDALONE_LINKS;
  tabs: TabItem[] = [];
  formNavigationLocked = false;

  constructor(
    private auth: AuthService,
    private router: Router
  ) {
    this.updateNavigationState();
    this.router.events
      .pipe(filter((event): event is NavigationEnd => event instanceof NavigationEnd))
      .subscribe(() => this.updateNavigationState());
  }

  // Solo Administrator ve el menú desplegable
  get isAdmin(): boolean {
    return this.auth.canByRole(["Administrator"]);
  }

  get showBottomNavigation(): boolean {
    const path = this.currentPath();
    return !!this.auth.getAccessToken() &&
      !!this.auth.getRole() &&
      path !== "login" &&
      path !== "register";
  }

  isActive(tab: TabItem): boolean {
    const segments = this.currentPath().split("/").filter(Boolean);
    const routeSegments = segments[0] === "tabs" ? segments.slice(1) : segments;
    const section = routeSegments[0];
    const primarySections = [
      "workorders",
      "appointments",
      "vehicles",
      "payment",
      "profile",
    ];

    return primarySections.includes(section) && tab.tab.split("/")[0] === section;
  }

  navigateToTab(event: Event, tab: TabItem): void {
    event.preventDefault();
    event.stopPropagation();

    if (this.formNavigationLocked) {
      return;
    }

    void this.router.navigateByUrl(`/${tab.href}`);
  }

  private currentPath(): string {
    return this.router.url.split(/[?#]/, 1)[0].replace(/^\//, "");
  }

  private updateNavigationState(): void {
    const role = this.auth.getRole();
    this.tabs = role
      ? TABS.filter(tab => tab.roles.includes(role))
      : [];

    const segments = this.currentPath().split("/").filter(Boolean);
    this.formNavigationLocked =
      segments.includes("form") ||
      segments.includes("confirm") ||
      segments.includes("register") ||
      segments.includes("profile");
  }
}
