/**
 * Table and function types for the samesay Supabase project, generated from the live schema
 * (Supabase type generator) after supabase/migrations/*. Regenerate after every migration.
 */
export type Database = {
  __InternalSupabase: {
    PostgrestVersion: "17.1";
  };
  public: {
    Tables: {
      calls: {
        Row: CallRow;
        Insert: Partial<CallRow> &
          Pick<
            CallRow,
            | "callee_id"
            | "caller_id"
            | "code"
            | "conversation_id"
            | "ring_expires_at"
            | "state"
            | "type"
          >;
        Update: Partial<CallRow>;
        ComputedFields: never;
        Relationships: [];
      };
      conversation_members: {
        Row: { conversation_id: string; joined_at: string; user_id: string };
        Insert: { conversation_id: string; joined_at?: string; user_id: string };
        Update: { conversation_id?: string; joined_at?: string; user_id?: string };
        ComputedFields: never;
        Relationships: [];
      };
      conversations: {
        Row: { created_at: string; id: string };
        Insert: { created_at?: string; id?: string };
        Update: { created_at?: string; id?: string };
        ComputedFields: never;
        Relationships: [];
      };
      device_tokens: {
        Row: {
          device_id: string;
          environment: string;
          kind: string;
          platform: string;
          token: string;
          updated_at: string;
          user_id: string;
        };
        Insert: {
          device_id: string;
          environment: string;
          kind: string;
          platform: string;
          token: string;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          device_id?: string;
          environment?: string;
          kind?: string;
          platform?: string;
          token?: string;
          updated_at?: string;
          user_id?: string;
        };
        ComputedFields: never;
        Relationships: [];
      };
      profiles: {
        Row: {
          created_at: string;
          display_name: string;
          id: string;
          is_guest: boolean;
          lang: string;
          username: string;
          voice_id: string | null;
        };
        Insert: {
          created_at?: string;
          display_name: string;
          id: string;
          is_guest?: boolean;
          lang?: string;
          username: string;
          voice_id?: string | null;
        };
        Update: {
          created_at?: string;
          display_name?: string;
          id?: string;
          is_guest?: boolean;
          lang?: string;
          username?: string;
          voice_id?: string | null;
        };
        ComputedFields: never;
        Relationships: [];
      };
    };
    Views: { [_ in never]: never };
    Functions: {
      rls_on_all_tables: { Args: Record<PropertyKey, never>; Returns: boolean };
      translated_seconds_today: { Args: { p_user: string }; Returns: number };
      register_device: {
        Args: {
          p_user: string;
          p_token: string;
          p_device_id: string;
          p_platform: string;
          p_kind: string;
          p_environment: string;
        };
        Returns: undefined;
      };
      take_rate_limit: {
        Args: { p_key: string; p_max: number; p_window_seconds: number };
        Returns: number;
      };
      start_call: {
        Args: {
          p_caller: string;
          p_code: string;
          p_conversation: string;
          p_ring_limit: number;
          p_ring_seconds: number;
          p_type: string;
        };
        Returns: CallRow;
      };
    };
    Enums: { [_ in never]: never };
    CompositeTypes: { [_ in never]: never };
  };
};

type CallRow = {
  answered_at: string | null;
  callee_id: string;
  callee_joined_at: string | null;
  caller_id: string;
  caller_joined_at: string | null;
  code: string;
  conversation_id: string;
  created_at: string;
  ended_at: string | null;
  id: string;
  ring_expires_at: string;
  seconds: number | null;
  state: string;
  translated: boolean;
  type: string;
};
