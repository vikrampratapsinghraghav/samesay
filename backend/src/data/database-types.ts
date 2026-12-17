/**
 * Table and function types for the samesay Supabase project, generated from the live schema
 * (Supabase type generator) after supabase/migrations/*. Regenerate after every migration.
 */
type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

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
        Row: {
          conversation_id: string;
          joined_at: string;
          user_id: string;
          last_delivered_at: string | null;
          last_read_at: string | null;
        };
        Insert: {
          conversation_id: string;
          joined_at?: string;
          user_id: string;
          last_delivered_at?: string | null;
          last_read_at?: string | null;
        };
        Update: {
          conversation_id?: string;
          joined_at?: string;
          user_id?: string;
          last_delivered_at?: string | null;
          last_read_at?: string | null;
        };
        ComputedFields: never;
        Relationships: [];
      };
      conversations: {
        Row: { created_at: string; id: string; pair_key: string | null };
        Insert: { created_at?: string; id?: string; pair_key?: string | null };
        Update: { created_at?: string; id?: string; pair_key?: string | null };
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
      messages: {
        Row: MessageRow;
        Insert: Partial<MessageRow> &
          Pick<
            MessageRow,
            "body" | "client_id" | "conversation_id" | "lang" | "sender_id" | "translation_status"
          >;
        Update: Partial<MessageRow>;
        ComputedFields: never;
        Relationships: [];
      };
      blocks: {
        Row: { blocker_id: string; blocked_id: string; created_at: string };
        Insert: { blocker_id: string; blocked_id: string; created_at?: string };
        Update: { blocker_id?: string; blocked_id?: string; created_at?: string };
        ComputedFields: never;
        Relationships: [];
      };
      feature_switches: {
        Row: { name: string; enabled: boolean; updated_at: string; updated_by: string | null };
        Insert: { name: string; enabled: boolean; updated_at?: string; updated_by?: string | null };
        Update: {
          name?: string;
          enabled?: boolean;
          updated_at?: string;
          updated_by?: string | null;
        };
        ComputedFields: never;
        Relationships: [];
      };
      voice_clones: {
        Row: {
          user_id: string;
          attempt_id: string;
          status: string;
          consent_at: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          user_id: string;
          attempt_id: string;
          status: string;
          consent_at: string;
          created_at?: string;
          updated_at?: string;
        };
        Update: { status?: string; updated_at?: string };
        ComputedFields: never;
        Relationships: [];
      };
      voice_deletions: {
        Row: { voice_id: string; queued_at: string };
        Insert: { voice_id: string; queued_at?: string };
        Update: { voice_id?: string; queued_at?: string };
        ComputedFields: never;
        Relationships: [];
      };
      admins: {
        Row: { user_id: string; added_at: string };
        Insert: { user_id: string; added_at?: string };
        Update: { user_id?: string; added_at?: string };
        ComputedFields: never;
        Relationships: [];
      };
      admin_audit: {
        Row: {
          id: number;
          admin_id: string;
          action: string;
          target: string | null;
          details: Json;
          created_at: string;
        };
        Insert: { admin_id: string; action: string; target?: string | null; details?: Json };
        Update: { [_ in never]: never };
        ComputedFields: never;
        Relationships: [];
      };
      profiles: {
        Row: ProfileRow;
        Insert: Partial<ProfileRow> & Pick<ProfileRow, "display_name" | "id" | "username">;
        Update: Partial<ProfileRow>;
        ComputedFields: never;
        Relationships: [];
      };
    };
    Views: { [_ in never]: never };
    Functions: {
      rls_on_all_tables: { Args: Record<PropertyKey, never>; Returns: boolean };
      schema_version: { Args: Record<PropertyKey, never>; Returns: number };
      translated_seconds_today: { Args: { p_user: string }; Returns: number };
      find_profile_by_phone: { Args: { p_phone: string }; Returns: string | null };
      search_people: {
        Args: { p_viewer: string; p_query: string; p_limit: number };
        Returns: {
          id: string;
          display_name: string;
          username: string;
          lang: string;
          last_seen_at: string | null;
        }[];
      };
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
      open_conversation: { Args: { p_user: string; p_other: string }; Returns: string };
      my_conversations: { Args: { p_user: string }; Returns: ConversationListRow[] };
      take_rate_limit: {
        Args: { p_key: string; p_max: number; p_window_seconds: number; p_cost?: number };
        Returns: number;
      };
      my_profile: { Args: { p_user: string }; Returns: MyProfileRow[] };
      block_user: { Args: { p_user: string; p_other: string }; Returns: undefined };
      file_report: {
        Args: {
          p_reporter: string;
          p_reported: string;
          p_message: string | null;
          p_reason: string;
          p_note: string | null;
        };
        Returns: string;
      };
      touch_last_seen: { Args: { p_user: string }; Returns: undefined };
      is_admin: { Args: { p_user: string }; Returns: boolean };
      start_voice_clone: { Args: { p_user: string; p_attempt: string }; Returns: undefined };
      finish_voice_clone: {
        Args: { p_user: string; p_attempt: string; p_voice_id: string | null };
        Returns: string | null;
      };
      delete_voice_clone: { Args: { p_user: string }; Returns: string | null };
      queue_voice_deletion: { Args: { p_voice_id: string }; Returns: undefined };
      pending_voice_deletions: { Args: { p_limit: number }; Returns: string[] };
      forget_voice_deletion: { Args: { p_voice_id: string }; Returns: undefined };
      fail_stale_translations: { Args: { p_before: string }; Returns: number };
      set_feature: {
        Args: { p_name: string; p_enabled: boolean; p_admin: string };
        Returns: undefined;
      };
      admin_usage: {
        Args: { p_days: number };
        Returns: {
          day: string;
          new_people: number;
          active_people: number;
          messages: number;
          translated_messages: number;
          calls: number;
          answered_calls: number;
          call_minutes: number;
          translated_call_minutes: number;
        }[];
      };
      delete_account: { Args: { p_user: string }; Returns: undefined };
      set_username: { Args: { p_user: string; p_username: string }; Returns: undefined };
      peek_rate_limit: {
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

type ProfileRow = {
  created_at: string;
  display_name: string;
  id: string;
  is_guest: boolean;
  lang: string;
  last_seen_at: string | null;
  username: string;
  username_changed_at: string | null;
  voice_id: string | null;
  deleted_at: string | null;
};

type MyProfileRow = {
  id: string;
  display_name: string;
  username: string;
  lang: string;
  is_guest: boolean;
  has_voice: boolean;
  phone: string | null;
  username_changed_at: string | null;
};

type MessageRow = {
  body: string;
  client_id: string;
  conversation_id: string;
  created_at: string;
  id: string;
  lang: string;
  sender_id: string;
  translation: string | null;
  translation_lang: string | null;
  translation_status: string;
  pending_since: string | null;
};

type ConversationListRow = {
  conversation_id: string;
  other_id: string;
  other_name: string;
  other_username: string;
  other_lang: string;
  other_last_seen_at: string | null;
  last_message_id: string | null;
  last_sender_id: string | null;
  last_body: string | null;
  last_translation: string | null;
  last_call_type: string | null;
  last_call_state: string | null;
  last_call_caller_id: string | null;
  last_at: string;
  unread: number;
  other_delivered_at: string | null;
  other_read_at: string | null;
};
