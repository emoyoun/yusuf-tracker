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
    PostgrestVersion: "14.4"
  }
  public: {
    Tables: {
      ai_insights: {
        Row: {
          analysis_summary: string
          child_id: string
          created_at: string
          date_range_end: string
          date_range_start: string
          id: string
          insights: NonNullable<Json>
          model: string | null
          trigger_source: string
        }
        ComputedFields: never
        Insert: {
          analysis_summary: string
          child_id?: string
          created_at?: string
          date_range_end: string
          date_range_start: string
          id?: string
          insights?: NonNullable<Json>
          model?: string | null
          trigger_source?: string
        }
        Update: {
          analysis_summary?: string
          child_id?: string
          created_at?: string
          date_range_end?: string
          date_range_start?: string
          id?: string
          insights?: NonNullable<Json>
          model?: string | null
          trigger_source?: string
        }
        Relationships: [
          {
            foreignKeyName: "ai_insights_child_id_fkey"
            columns: ["child_id"]
            isOneToOne: false
            referencedRelation: "children"
            referencedColumns: ["id"]
          },
        ]
      }
      checklist_items: {
        Row: {
          checklist_id: string
          created_at: string
          id: string
          is_done: boolean
          label: string
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          checklist_id: string
          created_at?: string
          id?: string
          is_done?: boolean
          label: string
          sort_order?: number
        }
        Update: {
          checklist_id?: string
          created_at?: string
          id?: string
          is_done?: boolean
          label?: string
          sort_order?: number
        }
        Relationships: [
          {
            foreignKeyName: "checklist_items_checklist_id_fkey"
            columns: ["checklist_id"]
            isOneToOne: false
            referencedRelation: "checklists"
            referencedColumns: ["id"]
          },
        ]
      }
      checklists: {
        Row: {
          child_id: string
          created_at: string
          id: string
          name: string
          slug: string
        }
        ComputedFields: never
        Insert: {
          child_id?: string
          created_at?: string
          id?: string
          name: string
          slug: string
        }
        Update: {
          child_id?: string
          created_at?: string
          id?: string
          name?: string
          slug?: string
        }
        Relationships: [
          {
            foreignKeyName: "checklists_child_id_fkey"
            columns: ["child_id"]
            isOneToOne: false
            referencedRelation: "children"
            referencedColumns: ["id"]
          },
        ]
      }
      child_invites: {
        Row: {
          accepted_at: string | null
          accepted_by: string | null
          child_id: string
          created_at: string
          created_by: string | null
          expires_at: string
          id: string
          role: string
          token_hash: string
        }
        ComputedFields: never
        Insert: {
          accepted_at?: string | null
          accepted_by?: string | null
          child_id: string
          created_at?: string
          created_by?: string | null
          expires_at?: string
          id?: string
          role: string
          token_hash: string
        }
        Update: {
          accepted_at?: string | null
          accepted_by?: string | null
          child_id?: string
          created_at?: string
          created_by?: string | null
          expires_at?: string
          id?: string
          role?: string
          token_hash?: string
        }
        Relationships: [
          {
            foreignKeyName: "child_invites_child_id_fkey"
            columns: ["child_id"]
            isOneToOne: false
            referencedRelation: "children"
            referencedColumns: ["id"]
          },
        ]
      }
      child_medications: {
        Row: {
          child_id: string
          created_at: string
          default_unit: string
          id: string
          is_active: boolean
          key: string
          label: string
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          child_id: string
          created_at?: string
          default_unit?: string
          id?: string
          is_active?: boolean
          key: string
          label: string
          sort_order?: number
        }
        Update: {
          child_id?: string
          created_at?: string
          default_unit?: string
          id?: string
          is_active?: boolean
          key?: string
          label?: string
          sort_order?: number
        }
        Relationships: [
          {
            foreignKeyName: "child_medications_child_id_fkey"
            columns: ["child_id"]
            isOneToOne: false
            referencedRelation: "children"
            referencedColumns: ["id"]
          },
        ]
      }
      child_members: {
        Row: {
          child_id: string
          created_at: string
          role: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          child_id: string
          created_at?: string
          role: string
          user_id: string
        }
        Update: {
          child_id?: string
          created_at?: string
          role?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "child_members_child_id_fkey"
            columns: ["child_id"]
            isOneToOne: false
            referencedRelation: "children"
            referencedColumns: ["id"]
          },
        ]
      }
      child_triggers: {
        Row: {
          child_id: string
          color: string | null
          created_at: string
          created_by: string | null
          id: string
          is_active: boolean
          label: string
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          child_id: string
          color?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          is_active?: boolean
          label: string
          sort_order?: number
        }
        Update: {
          child_id?: string
          color?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          is_active?: boolean
          label?: string
          sort_order?: number
        }
        Relationships: [
          {
            foreignKeyName: "child_triggers_child_id_fkey"
            columns: ["child_id"]
            isOneToOne: false
            referencedRelation: "children"
            referencedColumns: ["id"]
          },
        ]
      }
      children: {
        Row: {
          ai_insights_enabled: boolean
          avatar: string | null
          created_at: string
          created_by: string | null
          id: string
          nickname: string
        }
        ComputedFields: never
        Insert: {
          ai_insights_enabled?: boolean
          avatar?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          nickname: string
        }
        Update: {
          ai_insights_enabled?: boolean
          avatar?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          nickname?: string
        }
        Relationships: []
      }
      daily_log_outbursts: {
        Row: {
          child_id: string
          created_at: string
          id: string
          log_date: string
          occurrence_order: number
          outburst_minutes: number | null
          outburst_time: string | null
          outburst_trigger: string | null
          period: string
        }
        ComputedFields: never
        Insert: {
          child_id?: string
          created_at?: string
          id?: string
          log_date: string
          occurrence_order?: number
          outburst_minutes?: number | null
          outburst_time?: string | null
          outburst_trigger?: string | null
          period: string
        }
        Update: {
          child_id?: string
          created_at?: string
          id?: string
          log_date?: string
          occurrence_order?: number
          outburst_minutes?: number | null
          outburst_time?: string | null
          outburst_trigger?: string | null
          period?: string
        }
        Relationships: [
          {
            foreignKeyName: "daily_log_outbursts_child_id_fkey"
            columns: ["child_id"]
            isOneToOne: false
            referencedRelation: "children"
            referencedColumns: ["id"]
          },
        ]
      }
      daily_logs: {
        Row: {
          child_id: string
          created_at: string
          evening_appetite: string | null
          evening_doses: Json | null
          evening_had_outburst: boolean
          evening_meds: Json | null
          evening_mood: string | null
          evening_outburst_minutes: number | null
          evening_outburst_time: string | null
          evening_outburst_trigger: string | null
          id: string
          log_date: string
          morning_appetite: string | null
          morning_doses: Json | null
          morning_had_outburst: boolean
          morning_meds: Json | null
          morning_mood: string | null
          morning_outburst_minutes: number | null
          morning_outburst_time: string | null
          morning_outburst_trigger: string | null
          notes: string | null
          sleep_quality: number | null
        }
        ComputedFields: never
        Insert: {
          child_id?: string
          created_at?: string
          evening_appetite?: string | null
          evening_doses?: Json | null
          evening_had_outburst?: boolean
          evening_meds?: Json | null
          evening_mood?: string | null
          evening_outburst_minutes?: number | null
          evening_outburst_time?: string | null
          evening_outburst_trigger?: string | null
          id?: string
          log_date?: string
          morning_appetite?: string | null
          morning_doses?: Json | null
          morning_had_outburst?: boolean
          morning_meds?: Json | null
          morning_mood?: string | null
          morning_outburst_minutes?: number | null
          morning_outburst_time?: string | null
          morning_outburst_trigger?: string | null
          notes?: string | null
          sleep_quality?: number | null
        }
        Update: {
          child_id?: string
          created_at?: string
          evening_appetite?: string | null
          evening_doses?: Json | null
          evening_had_outburst?: boolean
          evening_meds?: Json | null
          evening_mood?: string | null
          evening_outburst_minutes?: number | null
          evening_outburst_time?: string | null
          evening_outburst_trigger?: string | null
          id?: string
          log_date?: string
          morning_appetite?: string | null
          morning_doses?: Json | null
          morning_had_outburst?: boolean
          morning_meds?: Json | null
          morning_mood?: string | null
          morning_outburst_minutes?: number | null
          morning_outburst_time?: string | null
          morning_outburst_trigger?: string | null
          notes?: string | null
          sleep_quality?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "daily_logs_child_id_fkey"
            columns: ["child_id"]
            isOneToOne: false
            referencedRelation: "children"
            referencedColumns: ["id"]
          },
        ]
      }
      daily_training_item_logs: {
        Row: {
          created_at: string
          id: string
          is_done: boolean
          log_date: string
          training_item_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          is_done?: boolean
          log_date?: string
          training_item_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          is_done?: boolean
          log_date?: string
          training_item_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "daily_training_item_logs_training_item_id_fkey"
            columns: ["training_item_id"]
            isOneToOne: false
            referencedRelation: "daily_training_items"
            referencedColumns: ["id"]
          },
        ]
      }
      daily_training_items: {
        Row: {
          created_at: string
          id: string
          label: string
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          label: string
          sort_order?: number
        }
        Update: {
          created_at?: string
          id?: string
          label?: string
          sort_order?: number
        }
        Relationships: []
      }
      medication_dose_changes: {
        Row: {
          changed_at: string
          child_id: string
          dose_unit: string | null
          dose_value: number | null
          effective_date: string
          id: string
          is_active: boolean
          med_key: string
          notes: string | null
          time_of_day: string
        }
        ComputedFields: never
        Insert: {
          changed_at?: string
          child_id?: string
          dose_unit?: string | null
          dose_value?: number | null
          effective_date: string
          id?: string
          is_active?: boolean
          med_key: string
          notes?: string | null
          time_of_day: string
        }
        Update: {
          changed_at?: string
          child_id?: string
          dose_unit?: string | null
          dose_value?: number | null
          effective_date?: string
          id?: string
          is_active?: boolean
          med_key?: string
          notes?: string | null
          time_of_day?: string
        }
        Relationships: [
          {
            foreignKeyName: "medication_dose_changes_child_id_fkey"
            columns: ["child_id"]
            isOneToOne: false
            referencedRelation: "children"
            referencedColumns: ["id"]
          },
        ]
      }
      pending_child_claims: {
        Row: {
          child_id: string
          email: string
          role: string
        }
        ComputedFields: never
        Insert: {
          child_id: string
          email: string
          role: string
        }
        Update: {
          child_id?: string
          email?: string
          role?: string
        }
        Relationships: [
          {
            foreignKeyName: "pending_child_claims_child_id_fkey"
            columns: ["child_id"]
            isOneToOne: false
            referencedRelation: "children"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          created_at: string
          display_name: string | null
          id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          display_name?: string | null
          id: string
        }
        Update: {
          created_at?: string
          display_name?: string | null
          id?: string
        }
        Relationships: []
      }
      training_plan_items: {
        Row: {
          created_at: string
          id: string
          instructions: string | null
          log_prompt: string
          plan_id: string
          section: string
          sort_order: number
          title: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          instructions?: string | null
          log_prompt?: string
          plan_id: string
          section?: string
          sort_order?: number
          title: string
        }
        Update: {
          created_at?: string
          id?: string
          instructions?: string | null
          log_prompt?: string
          plan_id?: string
          section?: string
          sort_order?: number
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "training_plan_items_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "training_plans"
            referencedColumns: ["id"]
          },
        ]
      }
      training_plan_progress: {
        Row: {
          created_at: string
          id: string
          is_done: boolean
          log_date: string
          log_value: string | null
          training_item_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          is_done?: boolean
          log_date?: string
          log_value?: string | null
          training_item_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          is_done?: boolean
          log_date?: string
          log_value?: string | null
          training_item_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "training_plan_progress_training_item_id_fkey"
            columns: ["training_item_id"]
            isOneToOne: false
            referencedRelation: "training_plan_items"
            referencedColumns: ["id"]
          },
        ]
      }
      training_plans: {
        Row: {
          child_id: string
          created_at: string
          description: string | null
          id: string
          is_archived: boolean
          name: string
          source_filename: string | null
        }
        ComputedFields: never
        Insert: {
          child_id?: string
          created_at?: string
          description?: string | null
          id?: string
          is_archived?: boolean
          name: string
          source_filename?: string | null
        }
        Update: {
          child_id?: string
          created_at?: string
          description?: string | null
          id?: string
          is_archived?: boolean
          name?: string
          source_filename?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "training_plans_child_id_fkey"
            columns: ["child_id"]
            isOneToOne: false
            referencedRelation: "children"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      accept_child_invite: { Args: { p_token: string }; Returns: string }
      add_child_trigger: {
        Args: { p_child_id: string; p_label: string }
        Returns: {
          child_id: string
          color: string | null
          created_at: string
          created_by: string | null
          id: string
          is_active: boolean
          label: string
          sort_order: number
        }
        SetofOptions: {
          from: "*"
          to: "child_triggers"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      checklist_child_id: { Args: { p_checklist_id: string }; Returns: string }
      create_child: {
        Args: { p_avatar?: string; p_nickname: string }
        Returns: string
      }
      create_child_invite: {
        Args: { p_child_id: string; p_role?: string }
        Returns: string
      }
      has_child_role: {
        Args: { p_child_id: string; p_roles: string[] }
        Returns: boolean
      }
      is_child_member: { Args: { p_child_id: string }; Returns: boolean }
      rename_child_trigger: {
        Args: {
          p_label: string
          p_trigger_id: string
          p_update_history?: boolean
        }
        Returns: {
          child_id: string
          color: string | null
          created_at: string
          created_by: string | null
          id: string
          is_active: boolean
          label: string
          sort_order: number
        }
        SetofOptions: {
          from: "*"
          to: "child_triggers"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      save_daily_log: {
        Args: {
          p_child_id: string
          p_log: Json
          p_log_date: string
          p_outbursts?: Json
        }
        Returns: {
          child_id: string
          created_at: string
          evening_appetite: string | null
          evening_doses: Json | null
          evening_had_outburst: boolean
          evening_meds: Json | null
          evening_mood: string | null
          evening_outburst_minutes: number | null
          evening_outburst_time: string | null
          evening_outburst_trigger: string | null
          id: string
          log_date: string
          morning_appetite: string | null
          morning_doses: Json | null
          morning_had_outburst: boolean
          morning_meds: Json | null
          morning_mood: string | null
          morning_outburst_minutes: number | null
          morning_outburst_time: string | null
          morning_outburst_trigger: string | null
          notes: string | null
          sleep_quality: number | null
        }
        SetofOptions: {
          from: "*"
          to: "daily_logs"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      seed_default_triggers: {
        Args: { p_child_id: string }
        Returns: undefined
      }
      shares_child_with: { Args: { p_user_id: string }; Returns: boolean }
      training_item_child_id: { Args: { p_item_id: string }; Returns: string }
      training_plan_child_id: { Args: { p_plan_id: string }; Returns: string }
    }
    Enums: {
      [_ in never]: never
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
  public: {
    Enums: {},
  },
} as const
