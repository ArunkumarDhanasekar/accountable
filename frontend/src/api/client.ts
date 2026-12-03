import type {
  ActivityType,
  ContactStatus,
  DealStage,
  UserActivityType,
} from "../lib/format";

export interface OrganizationSummary {
  id: number;
  name: string;
  website: string | null;
  industry: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
  contacts_count: number;
  open_deals_count: number;
  open_pipeline_usd: number;
}

export interface ContactItem {
  id: number;
  organization_id: number | null;
  organization_name: string | null;
  name: string;
  status: ContactStatus;
  email: string | null;
  phone: string | null;
  job_title: string | null;
  created_at: string;
  updated_at: string;
}

export interface DealItem {
  id: number;
  organization_id: number;
  organization_name: string;
  contact_id: number | null;
  contact_name: string | null;
  name: string;
  stage: DealStage;
  value_usd: number;
  probability: number;
  expected_value_usd: number;
  close_date: string | null;
  board_position: number;
  created_at: string;
  updated_at: string;
}

export interface ActivityItem {
  id: number;
  type: ActivityType;
  contact_id: number | null;
  contact_name: string | null;
  deal_id: number | null;
  deal_name: string | null;
  organization_id: number | null;
  organization_name: string | null;
  description: string;
  occurred_at: string;
  follow_up_date: string | null;
  follow_up_done: boolean;
  created_at: string;
  updated_at: string;
  is_overdue?: boolean;
  days_until_due?: number;
}

export interface OrganizationDetail extends Omit<
  OrganizationSummary,
  "contacts_count" | "open_deals_count" | "open_pipeline_usd"
> {
  contacts: ContactItem[];
  deals: DealItem[];
  timeline: ActivityItem[];
}

export interface ContactDetail extends ContactItem {
  organization: Omit<
    OrganizationSummary,
    "contacts_count" | "open_deals_count" | "open_pipeline_usd"
  > | null;
  deals: DealItem[];
  timeline: ActivityItem[];
}

export interface DealDetail extends DealItem {
  organization: Omit<
    OrganizationSummary,
    "contacts_count" | "open_deals_count" | "open_pipeline_usd"
  >;
  contact: ContactItem | null;
  timeline: ActivityItem[];
}

export interface DealsBoardSummary {
  open_pipeline_usd: number;
  expected_revenue_usd: number;
  open_deals_count: number;
}

export interface DealsListResponse {
  deals: DealItem[];
  summary: DealsBoardSummary;
}

export interface DashboardResponse {
  today: string;
  kpis: {
    open_pipeline_usd: number;
    expected_revenue_usd: number;
    won_revenue_12m_usd: number;
    won_deals_12m_count: number;
    open_deals_count: number;
    late_deals_count: number;
  };
  monthly_won_series: Array<{
    month: string;
    label: string;
    revenue_usd: number;
    deals_count: number;
  }>;
  pipeline_funnel: Array<{
    stage: DealStage;
    default_probability: number;
    deals_count: number;
    total_value_usd: number;
    expected_value_usd: number;
  }>;
  follow_ups: ActivityItem[];
  recent_activities: ActivityItem[];
}

export class ApiValidationError extends Error {
  fieldErrors: Record<string, string>;

  constructor(message: string, fieldErrors: Record<string, string> = {}) {
    super(message);
    this.name = "ApiValidationError";
    this.fieldErrors = fieldErrors;
  }
}

export function extractFieldErrors(err: unknown): Record<string, string> {
  if (err instanceof ApiValidationError) {
    return err.fieldErrors;
  }
  return {};
}

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
    ...init,
  });

  if (!res.ok) {
    let detail = `Request failed (${res.status})`;
    let fieldErrors: Record<string, string> = {};
    try {
      const body = await res.json();
      if (typeof body?.detail === "string") {
        detail = body.detail;
      }
      if (body?.field_errors && typeof body.field_errors === "object") {
        fieldErrors = body.field_errors as Record<string, string>;
      }
    } catch {
      // ignore non-JSON error
    }
    if (res.status === 422) {
      throw new ApiValidationError(detail, fieldErrors);
    }
    throw new Error(detail);
  }

  return res.json() as Promise<T>;
}

export const api = {
  getDashboard: (today: string) =>
    requestJson<DashboardResponse>(
      `/api/dashboard?today=${encodeURIComponent(today)}`,
    ),

  // Organizations
  listOrganizations: () =>
    requestJson<OrganizationSummary[]>("/api/organizations"),
  getOrganization: (id: number) =>
    requestJson<OrganizationDetail>(`/api/organizations/${id}`),
  createOrganization: (payload: {
    name: string;
    website?: string | null;
    industry?: string | null;
    notes?: string | null;
  }) =>
    requestJson<OrganizationSummary>("/api/organizations", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  updateOrganization: (
    id: number,
    payload: {
      name: string;
      website?: string | null;
      industry?: string | null;
      notes?: string | null;
    },
  ) =>
    requestJson<OrganizationSummary>(`/api/organizations/${id}`, {
      method: "PUT",
      body: JSON.stringify(payload),
    }),
  getOrganizationDeleteImpact: (id: number) =>
    requestJson<{
      contacts_count: number;
      deals_count: number;
      activities_count: number;
    }>(`/api/organizations/${id}/delete-impact`),
  deleteOrganization: (id: number) =>
    requestJson<{ deleted: boolean }>(`/api/organizations/${id}`, {
      method: "DELETE",
    }),

  // Contacts
  listContacts: (status?: ContactStatus | "all") =>
    requestJson<ContactItem[]>(
      status && status !== "all"
        ? `/api/contacts?status=${encodeURIComponent(status)}`
        : "/api/contacts",
    ),
  getContact: (id: number) => requestJson<ContactDetail>(`/api/contacts/${id}`),
  createContact: (payload: {
    name: string;
    status: ContactStatus;
    email?: string | null;
    phone?: string | null;
    job_title?: string | null;
    organization_id?: number | null;
  }) =>
    requestJson<ContactItem>("/api/contacts", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  updateContact: (
    id: number,
    payload: {
      name: string;
      status: ContactStatus;
      email?: string | null;
      phone?: string | null;
      job_title?: string | null;
      organization_id?: number | null;
    },
  ) =>
    requestJson<ContactItem>(`/api/contacts/${id}`, {
      method: "PUT",
      body: JSON.stringify(payload),
    }),
  getContactDeleteImpact: (id: number) =>
    requestJson<{ deals_unlinked_count: number; activities_count: number }>(
      `/api/contacts/${id}/delete-impact`,
    ),
  deleteContact: (id: number) =>
    requestJson<{ deleted: boolean }>(`/api/contacts/${id}`, {
      method: "DELETE",
    }),

  // Deals
  listDeals: (view: "table" | "board" = "table") =>
    requestJson<DealsListResponse>(`/api/deals?view=${view}`),
  getDeal: (id: number) => requestJson<DealDetail>(`/api/deals/${id}`),
  createDeal: (payload: {
    name: string;
    organization_id: number;
    contact_id?: number | null;
    stage: DealStage;
    value_usd: number;
    probability?: number;
    close_date?: string | null;
    today?: string;
  }) =>
    requestJson<DealItem>("/api/deals", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  updateDeal: (
    id: number,
    payload: {
      name: string;
      organization_id: number;
      contact_id?: number | null;
      stage: DealStage;
      value_usd: number;
      probability: number;
      close_date?: string | null;
      today?: string;
    },
  ) =>
    requestJson<DealItem>(`/api/deals/${id}`, {
      method: "PUT",
      body: JSON.stringify(payload),
    }),
  moveDeal: (
    id: number,
    payload: { stage: DealStage; target_index: number; today?: string },
  ) =>
    requestJson<{ deal: DealItem; board: DealsListResponse }>(
      `/api/deals/${id}/move`,
      {
        method: "POST",
        body: JSON.stringify(payload),
      },
    ),
  getDealDeleteImpact: (id: number) =>
    requestJson<{ activities_count: number }>(`/api/deals/${id}/delete-impact`),
  deleteDeal: (id: number) =>
    requestJson<{ deleted: boolean }>(`/api/deals/${id}`, { method: "DELETE" }),

  // Activities
  createActivity: (payload: {
    type: UserActivityType;
    contact_id?: number | null;
    deal_id?: number | null;
    description: string;
    occurred_at?: string | null;
    follow_up_date?: string | null;
    follow_up_done?: boolean;
  }) =>
    requestJson<ActivityItem>("/api/activities", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  updateActivity: (
    id: number,
    payload: {
      type: UserActivityType;
      contact_id?: number | null;
      deal_id?: number | null;
      description: string;
      occurred_at?: string | null;
      follow_up_date?: string | null;
      follow_up_done?: boolean;
    },
  ) =>
    requestJson<ActivityItem>(`/api/activities/${id}`, {
      method: "PUT",
      body: JSON.stringify(payload),
    }),
  toggleFollowUp: (id: number, follow_up_done: boolean) =>
    requestJson<ActivityItem>(`/api/activities/${id}/follow-up`, {
      method: "PATCH",
      body: JSON.stringify({ follow_up_done }),
    }),
  deleteActivity: (id: number) =>
    requestJson<{ deleted: boolean }>(`/api/activities/${id}`, {
      method: "DELETE",
    }),
};
