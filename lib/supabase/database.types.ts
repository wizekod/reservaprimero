export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.5"
  }
  graphql_public: {
    Tables: {
      [_ in never]: never
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      graphql: {
        Args: {
          extensions?: Json
          operationName?: string
          query?: string
          variables?: Json
        }
        Returns: Json
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
  public: {
    Tables: {
      appointments: {
        Row: {
          station_override: boolean
          business_id: string
          cancel_token: string
          created_at: string
          customer_id: string
          end_at: string
          id: string
          notes: string | null
          service_id: string
          staff_member_id: string
          start_at: string
          status: Database["public"]["Enums"]["appointment_status"]
          updated_at: string
        }
        Insert: {
          station_override?: boolean
          business_id: string
          cancel_token?: string
          created_at?: string
          customer_id: string
          end_at: string
          id?: string
          notes?: string | null
          service_id: string
          staff_member_id: string
          start_at: string
          status?: Database["public"]["Enums"]["appointment_status"]
          updated_at?: string
        }
        Update: {
          station_override?: boolean
          business_id?: string
          cancel_token?: string
          created_at?: string
          customer_id?: string
          end_at?: string
          id?: string
          notes?: string | null
          service_id?: string
          staff_member_id?: string
          start_at?: string
          status?: Database["public"]["Enums"]["appointment_status"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "appointments_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "appointments_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "appointments_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customer_contacts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "appointments_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "services"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "appointments_staff_member_id_fkey"
            columns: ["staff_member_id"]
            isOneToOne: false
            referencedRelation: "staff_members"
            referencedColumns: ["id"]
          },
        ]
      }
      availability_exceptions: {
        Row: {
          created_at: string
          date: string
          end_time: string | null
          id: string
          is_closed: boolean
          staff_member_id: string
          start_time: string | null
        }
        Insert: {
          created_at?: string
          date: string
          end_time?: string | null
          id?: string
          is_closed?: boolean
          staff_member_id: string
          start_time?: string | null
        }
        Update: {
          created_at?: string
          date?: string
          end_time?: string | null
          id?: string
          is_closed?: boolean
          staff_member_id?: string
          start_time?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "availability_exceptions_staff_member_id_fkey"
            columns: ["staff_member_id"]
            isOneToOne: false
            referencedRelation: "staff_members"
            referencedColumns: ["id"]
          },
        ]
      }
      availability_rules: {
        Row: {
          created_at: string
          day_of_week: number
          end_time: string
          id: string
          staff_member_id: string
          start_time: string
        }
        Insert: {
          created_at?: string
          day_of_week: number
          end_time: string
          id?: string
          staff_member_id: string
          start_time: string
        }
        Update: {
          created_at?: string
          day_of_week?: number
          end_time?: string
          id?: string
          staff_member_id?: string
          start_time?: string
        }
        Relationships: [
          {
            foreignKeyName: "availability_rules_staff_member_id_fkey"
            columns: ["staff_member_id"]
            isOneToOne: false
            referencedRelation: "staff_members"
            referencedColumns: ["id"]
          },
        ]
      }
      businesses: {
        Row: {
          station_count: number | null
          address: string | null
          brand_color: string | null
          cancellation_notice_hours: number
          created_at: string
          id: string
          logo_path: string | null
          max_booking_days: number
          min_booking_notice_hours: number
          name: string
          notify_staff_on_booking: boolean
          phone: string | null
          phone_country_code: string | null
          plan_id: string | null
          slot_interval_minutes: number
          slug: string
          staff_digest_hour: number
          status: Database["public"]["Enums"]["business_status"]
          stripe_customer_id: string | null
          stripe_subscription_id: string | null
          subscription_status: string | null
          timezone: string
          billing_start_date: string | null
          trial_ends_at: string | null
          updated_at: string
        }
        Insert: {
          station_count?: number | null
          address?: string | null
          brand_color?: string | null
          cancellation_notice_hours?: number
          created_at?: string
          id?: string
          logo_path?: string | null
          max_booking_days?: number
          min_booking_notice_hours?: number
          name: string
          notify_staff_on_booking?: boolean
          phone?: string | null
          phone_country_code?: string | null
          plan_id?: string | null
          slot_interval_minutes?: number
          slug: string
          staff_digest_hour?: number
          status?: Database["public"]["Enums"]["business_status"]
          stripe_customer_id?: string | null
          stripe_subscription_id?: string | null
          subscription_status?: string | null
          timezone?: string
          billing_start_date?: string | null
          trial_ends_at?: string | null
          updated_at?: string
        }
        Update: {
          station_count?: number | null
          address?: string | null
          brand_color?: string | null
          cancellation_notice_hours?: number
          created_at?: string
          id?: string
          logo_path?: string | null
          max_booking_days?: number
          min_booking_notice_hours?: number
          name?: string
          notify_staff_on_booking?: boolean
          phone?: string | null
          phone_country_code?: string | null
          plan_id?: string | null
          slot_interval_minutes?: number
          slug?: string
          staff_digest_hour?: number
          status?: Database["public"]["Enums"]["business_status"]
          stripe_customer_id?: string | null
          stripe_subscription_id?: string | null
          subscription_status?: string | null
          timezone?: string
          billing_start_date?: string | null
          trial_ends_at?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "businesses_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "subscription_plans"
            referencedColumns: ["id"]
          },
        ]
      }
      customer_notes: {
        Row: {
          appointment_id: string | null
          author_id: string | null
          body: string
          business_id: string
          created_at: string
          customer_id: string
          id: string
          pinned: boolean
          updated_at: string
        }
        Insert: {
          appointment_id?: string | null
          author_id?: string | null
          body: string
          business_id: string
          created_at?: string
          customer_id: string
          id?: string
          pinned?: boolean
          updated_at?: string
        }
        Update: {
          appointment_id?: string | null
          author_id?: string | null
          body?: string
          business_id?: string
          created_at?: string
          customer_id?: string
          id?: string
          pinned?: boolean
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "customer_notes_appointment_id_fkey"
            columns: ["appointment_id"]
            isOneToOne: false
            referencedRelation: "appointments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "customer_notes_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "customer_notes_customer_fk"
            columns: ["customer_id", "business_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id", "business_id"]
          },
        ]
      }
      customers: {
        Row: {
          business_id: string
          created_at: string
          email: string | null
          id: string
          name: string
          phone: string | null
          phone_key: string | null
          updated_at: string
        }
        Insert: {
          business_id: string
          created_at?: string
          email?: string | null
          id?: string
          name: string
          phone?: string | null
          phone_key?: string | null
          updated_at?: string
        }
        Update: {
          business_id?: string
          created_at?: string
          email?: string | null
          id?: string
          name?: string
          phone?: string | null
          phone_key?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "customers_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
        ]
      }
      daily_digest_log: {
        Row: {
          business_id: string
          id: string
          local_date: string
          sent_at: string
          staff_member_id: string | null
        }
        Insert: {
          business_id: string
          id?: string
          local_date: string
          sent_at?: string
          staff_member_id?: string | null
        }
        Update: {
          business_id?: string
          id?: string
          local_date?: string
          sent_at?: string
          staff_member_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "daily_digest_log_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "daily_digest_log_staff_member_id_fkey"
            columns: ["staff_member_id"]
            isOneToOne: false
            referencedRelation: "staff_members"
            referencedColumns: ["id"]
          },
        ]
      }
      notifications_log: {
        Row: {
          appointment_id: string
          channel: Database["public"]["Enums"]["notification_channel"]
          created_at: string
          error: string | null
          id: string
          recipient: string
          reminder_offset_minutes: number | null
          sent_at: string | null
          status: Database["public"]["Enums"]["notification_status"]
          type: Database["public"]["Enums"]["notification_type"]
        }
        Insert: {
          appointment_id: string
          channel: Database["public"]["Enums"]["notification_channel"]
          created_at?: string
          error?: string | null
          id?: string
          recipient?: string
          reminder_offset_minutes?: number | null
          sent_at?: string | null
          status?: Database["public"]["Enums"]["notification_status"]
          type: Database["public"]["Enums"]["notification_type"]
        }
        Update: {
          appointment_id?: string
          channel?: Database["public"]["Enums"]["notification_channel"]
          created_at?: string
          error?: string | null
          id?: string
          recipient?: string
          reminder_offset_minutes?: number | null
          sent_at?: string | null
          status?: Database["public"]["Enums"]["notification_status"]
          type?: Database["public"]["Enums"]["notification_type"]
        }
        Relationships: [
          {
            foreignKeyName: "notifications_log_appointment_id_fkey"
            columns: ["appointment_id"]
            isOneToOne: false
            referencedRelation: "appointments"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          avatar_url: string | null
          business_id: string | null
          created_at: string
          full_name: string | null
          id: string
          phone: string | null
          role: Database["public"]["Enums"]["user_role"]
          updated_at: string
        }
        Insert: {
          avatar_url?: string | null
          business_id?: string | null
          created_at?: string
          full_name?: string | null
          id: string
          phone?: string | null
          role?: Database["public"]["Enums"]["user_role"]
          updated_at?: string
        }
        Update: {
          avatar_url?: string | null
          business_id?: string | null
          created_at?: string
          full_name?: string | null
          id?: string
          phone?: string | null
          role?: Database["public"]["Enums"]["user_role"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "profiles_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
        ]
      }
      push_subscriptions: {
        Row: {
          auth: string
          created_at: string
          endpoint: string
          id: string
          last_seen_at: string
          p256dh: string
          profile_id: string
          user_agent: string | null
        }
        Insert: {
          auth: string
          created_at?: string
          endpoint: string
          id?: string
          last_seen_at?: string
          p256dh: string
          profile_id: string
          user_agent?: string | null
        }
        Update: {
          auth?: string
          created_at?: string
          endpoint?: string
          id?: string
          last_seen_at?: string
          p256dh?: string
          profile_id?: string
          user_agent?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "push_subscriptions_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      services: {
        Row: {
          uses_station: boolean
          active: boolean
          buffer_minutes: number
          business_id: string
          color: string | null
          created_at: string
          description: string | null
          duration_minutes: number
          id: string
          image_path: string | null
          name: string
          price: number
          updated_at: string
        }
        Insert: {
          uses_station?: boolean
          active?: boolean
          buffer_minutes?: number
          business_id: string
          color?: string | null
          created_at?: string
          description?: string | null
          duration_minutes: number
          id?: string
          image_path?: string | null
          name: string
          price?: number
          updated_at?: string
        }
        Update: {
          uses_station?: boolean
          active?: boolean
          buffer_minutes?: number
          business_id?: string
          color?: string | null
          created_at?: string
          description?: string | null
          duration_minutes?: number
          id?: string
          image_path?: string | null
          name?: string
          price?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "services_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
        ]
      }
      staff_members: {
        Row: {
          active: boolean
          avatar_path: string | null
          booking_scope: string
          business_id: string
          can_edit_customers: boolean
          can_manage_all_appointments: boolean
          can_see_customer_contact: boolean
          can_view_all_appointments: boolean
          color: string | null
          created_at: string
          customers_scope: string
          display_name: string
          id: string
          invited_email: string | null
          profile_id: string | null
          updated_at: string
        }
        Insert: {
          active?: boolean
          avatar_path?: string | null
          booking_scope?: string
          business_id: string
          can_edit_customers?: boolean
          can_manage_all_appointments?: boolean
          can_see_customer_contact?: boolean
          can_view_all_appointments?: boolean
          color?: string | null
          created_at?: string
          customers_scope?: string
          display_name: string
          id?: string
          invited_email?: string | null
          profile_id?: string | null
          updated_at?: string
        }
        Update: {
          active?: boolean
          avatar_path?: string | null
          booking_scope?: string
          business_id?: string
          can_edit_customers?: boolean
          can_manage_all_appointments?: boolean
          can_see_customer_contact?: boolean
          can_view_all_appointments?: boolean
          color?: string | null
          created_at?: string
          customers_scope?: string
          display_name?: string
          id?: string
          invited_email?: string | null
          profile_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "staff_members_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "staff_members_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      staff_services: {
        Row: {
          service_id: string
          staff_member_id: string
        }
        Insert: {
          service_id: string
          staff_member_id: string
        }
        Update: {
          service_id?: string
          staff_member_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "staff_services_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "services"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "staff_services_staff_member_id_fkey"
            columns: ["staff_member_id"]
            isOneToOne: false
            referencedRelation: "staff_members"
            referencedColumns: ["id"]
          },
        ]
      }
      subscription_payments: {
        Row: {
          amount: number
          business_id: string
          created_at: string
          id: string
          note: string | null
          paid_on: string
          period_end: string
          period_start: string
        }
        Insert: {
          amount: number
          business_id: string
          created_at?: string
          id?: string
          note?: string | null
          paid_on: string
          period_end: string
          period_start: string
        }
        Update: {
          amount?: number
          business_id?: string
          created_at?: string
          id?: string
          note?: string | null
          paid_on?: string
          period_end?: string
          period_start?: string
        }
        Relationships: [
          {
            foreignKeyName: "subscription_payments_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
        ]
      }
      subscription_plans: {
        Row: {
          created_at: string
          features: Json
          id: string
          monthly_booking_limit: number | null
          name: string
          price: number
          stripe_price_id: string | null
        }
        Insert: {
          created_at?: string
          features?: Json
          id?: string
          monthly_booking_limit?: number | null
          name: string
          price?: number
          stripe_price_id?: string | null
        }
        Update: {
          created_at?: string
          features?: Json
          id?: string
          monthly_booking_limit?: number | null
          name?: string
          price?: number
          stripe_price_id?: string | null
        }
        Relationships: []
      }
    }
    Views: {
      customer_contacts: {
        Row: {
          business_id: string
          created_at: string
          email: string | null
          id: string
          is_mine: boolean
          name: string
          phone: string | null
          phone_key: string | null
          phone_last4: string | null
        }
        Relationships: [
          {
            foreignKeyName: "customers_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Functions: {
      can_read_customer: {
        Args: { p_business_id: string; p_customer_id: string }
        Returns: boolean
      }
      can_see_customer_contact: {
        Args: { p_business_id: string }
        Returns: boolean
      }
      can_write_staff_service: {
        Args: { p_service_id: string; p_staff_member_id: string }
        Returns: boolean
      }
      current_business_id: { Args: never; Returns: string }
      current_staff_member_ids: { Args: never; Returns: string[] }
      current_user_role: {
        Args: never
        Returns: Database["public"]["Enums"]["user_role"]
      }
      customer_phone_key: {
        Args: { dial: string; raw: string }
        Returns: string
      }
      is_my_customer: { Args: { p_customer_id: string }; Returns: boolean }
      is_business_admin: {
        Args: { target_business_id: string }
        Returns: boolean
      }
      is_server_role: { Args: never; Returns: boolean }
      is_superadmin: { Args: never; Returns: boolean }
      owns_media_path: { Args: { object_name: string }; Returns: boolean }
      phone_dial_code: { Args: { tz: string }; Returns: string }
      stations_in_use: {
        Args: {
          p_business_id: string
          p_end: string
          p_exclude_id?: string
          p_start: string
        }
        Returns: number
      }
      revoke_user_sessions: { Args: { p_user_id: string }; Returns: undefined }
      upsert_customer: {
        Args: {
          p_business_id: string
          p_email?: string
          p_name: string
          p_phone: string
        }
        Returns: string
      }
    }
    Enums: {
      appointment_status: "confirmed" | "cancelled" | "no_show"
      business_status: "active" | "suspended" | "trial"
      notification_channel: "email" | "whatsapp" | "push"
      notification_status: "pending" | "sent" | "failed"
      notification_type: "confirmation" | "reminder" | "cancellation"
      user_role: "superadmin" | "business_admin" | "staff"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {
      appointment_status: ["confirmed", "cancelled", "no_show"],
      business_status: ["active", "suspended", "trial"],
      notification_channel: ["email", "whatsapp", "push"],
      notification_status: ["pending", "sent", "failed"],
      notification_type: ["confirmation", "reminder", "cancellation"],
      user_role: ["superadmin", "business_admin", "staff"],
    },
  },
} as const

// ── Aliases de dominio (añadidos a mano; conservar al regenerar con
//    `npx supabase gen types typescript --project-id <ref> > lib/supabase/database.types.ts`) ──
export type UserRole = Enums<"user_role">;
export type BusinessStatus = Enums<"business_status">;
export type AppointmentStatus = Enums<"appointment_status">;

export type ProfileRow = Tables<"profiles">;
export type BusinessRow = Tables<"businesses">;
export type SubscriptionPlanRow = Tables<"subscription_plans">;
export type ServiceRow = Tables<"services">;
export type StaffMemberRow = Tables<"staff_members">;
export type CustomerRow = Tables<"customers">;
export type CustomerNoteRow = Tables<"customer_notes">;
