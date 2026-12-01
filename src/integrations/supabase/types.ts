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
    PostgrestVersion: "14.18"
  }
  public: {
    Tables: {
      academic_book_analyses: {
        Row: {
          analyzed_at: string
          book_id: string
          message: string | null
          method: string
          page_count: number
          units: NonNullable<Json>
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          analyzed_at?: string
          book_id: string
          message?: string | null
          method?: string
          page_count?: number
          units?: NonNullable<Json>
          updated_at?: string
          user_id: string
        }
        Update: {
          analyzed_at?: string
          book_id?: string
          message?: string | null
          method?: string
          page_count?: number
          units?: NonNullable<Json>
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "academic_book_analyses_book_id_fkey"
            columns: ["book_id"]
            isOneToOne: false
            referencedRelation: "library_books"
            referencedColumns: ["id"]
          },
        ]
      }
      academic_profiles: {
        Row: {
          book_id: string | null
          book_ids: string[]
          book_title: string | null
          curriculum: string
          grade: number
          onboarding_completed_at: string
          study_goal: string
          study_goal_detail: string | null
          subjects: string[]
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          book_id?: string | null
          book_ids?: string[]
          book_title?: string | null
          curriculum: string
          grade: number
          onboarding_completed_at?: string
          study_goal: string
          study_goal_detail?: string | null
          subjects?: string[]
          updated_at?: string
          user_id: string
        }
        Update: {
          book_id?: string | null
          book_ids?: string[]
          book_title?: string | null
          curriculum?: string
          grade?: number
          onboarding_completed_at?: string
          study_goal?: string
          study_goal_detail?: string | null
          subjects?: string[]
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "academic_profiles_book_id_fkey"
            columns: ["book_id"]
            isOneToOne: false
            referencedRelation: "library_books"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "academic_profiles_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      access_codes: {
        Row: {
          code: string
          code_type: string
          created_at: string | null
          created_by: string | null
          expires_at: string | null
          id: string
          is_used: boolean | null
          used_by: string | null
        }
        ComputedFields: never
        Insert: {
          code: string
          code_type: string
          created_at?: string | null
          created_by?: string | null
          expires_at?: string | null
          id?: string
          is_used?: boolean | null
          used_by?: string | null
        }
        Update: {
          code?: string
          code_type?: string
          created_at?: string | null
          created_by?: string | null
          expires_at?: string | null
          id?: string
          is_used?: boolean | null
          used_by?: string | null
        }
        Relationships: []
      }
      account_deletion_request_events: {
        Row: {
          action: string
          actor_id: string | null
          created_at: string
          id: string
          note: string | null
          request_id: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id?: string | null
          created_at?: string
          id?: string
          note?: string | null
          request_id?: string | null
        }
        Update: {
          action?: string
          actor_id?: string | null
          created_at?: string
          id?: string
          note?: string | null
          request_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "account_deletion_request_events_request_id_fkey"
            columns: ["request_id"]
            isOneToOne: false
            referencedRelation: "account_deletion_requests"
            referencedColumns: ["id"]
          },
        ]
      }
      account_deletion_requests: {
        Row: {
          id: string
          previous_account_status: string | null
          requested_at: string
          requested_email: string
          requested_username: string | null
          requester_note: string | null
          resolution_note: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          source: string
          status: string
          suspension_applied_by_request: boolean
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          id?: string
          previous_account_status?: string | null
          requested_at?: string
          requested_email: string
          requested_username?: string | null
          requester_note?: string | null
          resolution_note?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          source: string
          status?: string
          suspension_applied_by_request?: boolean
          user_id?: string | null
        }
        Update: {
          id?: string
          previous_account_status?: string | null
          requested_at?: string
          requested_email?: string
          requested_username?: string | null
          requester_note?: string | null
          resolution_note?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          source?: string
          status?: string
          suspension_applied_by_request?: boolean
          user_id?: string | null
        }
        Relationships: []
      }
      achievements: {
        Row: {
          category: string
          created_at: string
          description: string
          icon: string
          id: string
          name: string
          rarity: string | null
          requirement_type: string
          requirement_value: number
          reward_coins: number | null
          reward_xp: number | null
        }
        ComputedFields: never
        Insert: {
          category: string
          created_at?: string
          description: string
          icon: string
          id?: string
          name: string
          rarity?: string | null
          requirement_type: string
          requirement_value?: number
          reward_coins?: number | null
          reward_xp?: number | null
        }
        Update: {
          category?: string
          created_at?: string
          description?: string
          icon?: string
          id?: string
          name?: string
          rarity?: string | null
          requirement_type?: string
          requirement_value?: number
          reward_coins?: number | null
          reward_xp?: number | null
        }
        Relationships: []
      }
      admin_audit_logs: {
        Row: {
          action: string
          actor_id: string
          created_at: string
          id: string
          metadata: NonNullable<Json>
          target_id: string | null
          target_type: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id: string
          created_at?: string
          id?: string
          metadata?: NonNullable<Json>
          target_id?: string | null
          target_type?: string | null
        }
        Update: {
          action?: string
          actor_id?: string
          created_at?: string
          id?: string
          metadata?: NonNullable<Json>
          target_id?: string | null
          target_type?: string | null
        }
        Relationships: []
      }
      ai_content: {
        Row: {
          action: string
          book_id: string
          created_at: string
          id: string
          response: string
          source_excerpt: string
          source_hash: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          action: string
          book_id: string
          created_at?: string
          id?: string
          response?: string
          source_excerpt?: string
          source_hash: string
          user_id: string
        }
        Update: {
          action?: string
          book_id?: string
          created_at?: string
          id?: string
          response?: string
          source_excerpt?: string
          source_hash?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "ai_content_book_id_fkey"
            columns: ["book_id"]
            isOneToOne: false
            referencedRelation: "library_books"
            referencedColumns: ["id"]
          },
        ]
      }
      ai_generated_questions: {
        Row: {
          answer: string
          book_id: string
          created_at: string
          difficulty: string
          id: string
          page_number: number
          question: string
          source_excerpt: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          answer: string
          book_id: string
          created_at?: string
          difficulty?: string
          id?: string
          page_number?: number
          question: string
          source_excerpt?: string
          user_id: string
        }
        Update: {
          answer?: string
          book_id?: string
          created_at?: string
          difficulty?: string
          id?: string
          page_number?: number
          question?: string
          source_excerpt?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "ai_generated_questions_book_id_fkey"
            columns: ["book_id"]
            isOneToOne: false
            referencedRelation: "library_books"
            referencedColumns: ["id"]
          },
        ]
      }
      ai_response_report_evidence: {
        Row: {
          conversation_id: string | null
          created_at: string
          id: string
          reporter_id: string
          response_fingerprint: string
          response_text: string
          source: string
        }
        ComputedFields: never
        Insert: {
          conversation_id?: string | null
          created_at?: string
          id?: string
          reporter_id: string
          response_fingerprint: string
          response_text: string
          source: string
        }
        Update: {
          conversation_id?: string | null
          created_at?: string
          id?: string
          reporter_id?: string
          response_fingerprint?: string
          response_text?: string
          source?: string
        }
        Relationships: [
          {
            foreignKeyName: "ai_response_report_evidence_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "ai_tutor_conversations"
            referencedColumns: ["id"]
          },
        ]
      }
      ai_tutor_conversations: {
        Row: {
          created_at: string
          id: string
          messages: Json | null
          subject: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          messages?: Json | null
          subject?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          messages?: Json | null
          subject?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      analytics: {
        Row: {
          accuracy: number | null
          average_time_per_question: number | null
          created_at: string | null
          id: string
          last_updated: string | null
          speed: number | null
          strong_topics: Json | null
          subject: string
          total_correct: number | null
          total_questions_attempted: number | null
          user_id: string
          weak_topics: Json | null
        }
        ComputedFields: never
        Insert: {
          accuracy?: number | null
          average_time_per_question?: number | null
          created_at?: string | null
          id?: string
          last_updated?: string | null
          speed?: number | null
          strong_topics?: Json | null
          subject: string
          total_correct?: number | null
          total_questions_attempted?: number | null
          user_id: string
          weak_topics?: Json | null
        }
        Update: {
          accuracy?: number | null
          average_time_per_question?: number | null
          created_at?: string | null
          id?: string
          last_updated?: string | null
          speed?: number | null
          strong_topics?: Json | null
          subject?: string
          total_correct?: number | null
          total_questions_attempted?: number | null
          user_id?: string
          weak_topics?: Json | null
        }
        Relationships: []
      }
      announcement_reads: {
        Row: {
          announcement_id: string
          id: string
          read_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          announcement_id: string
          id?: string
          read_at?: string
          user_id: string
        }
        Update: {
          announcement_id?: string
          id?: string
          read_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "announcement_reads_announcement_id_fkey"
            columns: ["announcement_id"]
            isOneToOne: false
            referencedRelation: "announcements"
            referencedColumns: ["id"]
          },
        ]
      }
      announcements: {
        Row: {
          author_id: string
          content: string
          created_at: string | null
          id: string
          is_read: boolean | null
          target_id: string | null
          target_type: string
          title: string
        }
        ComputedFields: never
        Insert: {
          author_id: string
          content: string
          created_at?: string | null
          id?: string
          is_read?: boolean | null
          target_id?: string | null
          target_type: string
          title: string
        }
        Update: {
          author_id?: string
          content?: string
          created_at?: string | null
          id?: string
          is_read?: boolean | null
          target_id?: string | null
          target_type?: string
          title?: string
        }
        Relationships: []
      }
      avatar_items: {
        Row: {
          category: string
          created_at: string
          description: string | null
          id: string
          name: string
          preview: string
          price_coins: number | null
          price_gems: number | null
          rarity: string | null
        }
        ComputedFields: never
        Insert: {
          category: string
          created_at?: string
          description?: string | null
          id?: string
          name: string
          preview: string
          price_coins?: number | null
          price_gems?: number | null
          rarity?: string | null
        }
        Update: {
          category?: string
          created_at?: string
          description?: string | null
          id?: string
          name?: string
          preview?: string
          price_coins?: number | null
          price_gems?: number | null
          rarity?: string | null
        }
        Relationships: []
      }
      book_permissions: {
        Row: {
          book_id: string
          can_read: boolean
          created_at: string
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          book_id: string
          can_read?: boolean
          created_at?: string
          id?: string
          user_id: string
        }
        Update: {
          book_id?: string
          can_read?: boolean
          created_at?: string
          id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "book_permissions_book_id_fkey"
            columns: ["book_id"]
            isOneToOne: false
            referencedRelation: "library_books"
            referencedColumns: ["id"]
          },
        ]
      }
      book_uploads: {
        Row: {
          book_id: string
          created_at: string
          id: string
          moderated_at: string | null
          moderated_by: string | null
          moderation_note: string | null
          school_id: string | null
          school_review_status: string | null
          school_section_id: string | null
          school_teacher_membership_id: string | null
          status: string
          updated_at: string
          uploader_id: string
        }
        ComputedFields: never
        Insert: {
          book_id: string
          created_at?: string
          id?: string
          moderated_at?: string | null
          moderated_by?: string | null
          moderation_note?: string | null
          school_id?: string | null
          school_review_status?: string | null
          school_section_id?: string | null
          school_teacher_membership_id?: string | null
          status?: string
          updated_at?: string
          uploader_id: string
        }
        Update: {
          book_id?: string
          created_at?: string
          id?: string
          moderated_at?: string | null
          moderated_by?: string | null
          moderation_note?: string | null
          school_id?: string | null
          school_review_status?: string | null
          school_section_id?: string | null
          school_teacher_membership_id?: string | null
          status?: string
          updated_at?: string
          uploader_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "book_uploads_book_id_fkey"
            columns: ["book_id"]
            isOneToOne: true
            referencedRelation: "library_books"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "book_uploads_school_book_fk"
            columns: ["book_id", "school_id"]
            isOneToOne: false
            referencedRelation: "library_books"
            referencedColumns: ["id", "school_id"]
          },
          {
            foreignKeyName: "book_uploads_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "book_uploads_school_section_fk"
            columns: ["school_section_id", "school_id"]
            isOneToOne: false
            referencedRelation: "school_sections"
            referencedColumns: ["id", "school_id"]
          },
          {
            foreignKeyName: "book_uploads_school_teacher_fk"
            columns: ["school_teacher_membership_id", "school_id"]
            isOneToOne: false
            referencedRelation: "school_memberships"
            referencedColumns: ["id", "school_id"]
          },
        ]
      }
      chat_group_members: {
        Row: {
          group_id: string
          id: string
          joined_at: string
          last_read_at: string
          role: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          group_id: string
          id?: string
          joined_at?: string
          last_read_at?: string
          role?: string
          user_id: string
        }
        Update: {
          group_id?: string
          id?: string
          joined_at?: string
          last_read_at?: string
          role?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "chat_group_members_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "chat_groups"
            referencedColumns: ["id"]
          },
        ]
      }
      chat_groups: {
        Row: {
          avatar_url: string | null
          created_at: string
          created_by: string
          description: string | null
          group_type: string
          id: string
          name: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          created_at?: string
          created_by: string
          description?: string | null
          group_type?: string
          id?: string
          name: string
          updated_at?: string
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          created_by?: string
          description?: string | null
          group_type?: string
          id?: string
          name?: string
          updated_at?: string
        }
        Relationships: []
      }
      class_students: {
        Row: {
          class_id: string
          id: string
          joined_at: string | null
          student_id: string
        }
        ComputedFields: never
        Insert: {
          class_id: string
          id?: string
          joined_at?: string | null
          student_id: string
        }
        Update: {
          class_id?: string
          id?: string
          joined_at?: string | null
          student_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "class_students_class_id_fkey"
            columns: ["class_id"]
            isOneToOne: false
            referencedRelation: "classes"
            referencedColumns: ["id"]
          },
        ]
      }
      classes: {
        Row: {
          class_code: string
          created_at: string | null
          description: string | null
          grade: string | null
          id: string
          name: string
          subject: string | null
          teacher_id: string
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          class_code: string
          created_at?: string | null
          description?: string | null
          grade?: string | null
          id?: string
          name: string
          subject?: string | null
          teacher_id: string
          updated_at?: string | null
        }
        Update: {
          class_code?: string
          created_at?: string | null
          description?: string | null
          grade?: string | null
          id?: string
          name?: string
          subject?: string | null
          teacher_id?: string
          updated_at?: string | null
        }
        Relationships: []
      }
      curriculum_textbook_catalog: {
        Row: {
          book_title: string
          created_at: string
          curriculum_year_ec: number
          grade_level: number
          id: string
          notes: string
          official_portal_url: string | null
          resource_type: string
          source_name: string
          source_status: string
          source_url: string
          subject: string
        }
        ComputedFields: never
        Insert: {
          book_title: string
          created_at?: string
          curriculum_year_ec?: number
          grade_level: number
          id?: string
          notes?: string
          official_portal_url?: string | null
          resource_type?: string
          source_name: string
          source_status?: string
          source_url: string
          subject: string
        }
        Update: {
          book_title?: string
          created_at?: string
          curriculum_year_ec?: number
          grade_level?: number
          id?: string
          notes?: string
          official_portal_url?: string | null
          resource_type?: string
          source_name?: string
          source_status?: string
          source_url?: string
          subject?: string
        }
        Relationships: []
      }
      daily_challenge_attempts: {
        Row: {
          challenge_date: string
          created_at: string
          id: string
          is_correct: boolean
          question_id: string
          user_id: string
          xp_awarded: number
        }
        ComputedFields: never
        Insert: {
          challenge_date: string
          created_at?: string
          id?: string
          is_correct: boolean
          question_id: string
          user_id: string
          xp_awarded?: number
        }
        Update: {
          challenge_date?: string
          created_at?: string
          id?: string
          is_correct?: boolean
          question_id?: string
          user_id?: string
          xp_awarded?: number
        }
        Relationships: [
          {
            foreignKeyName: "daily_challenge_attempts_question_id_fkey"
            columns: ["question_id"]
            isOneToOne: false
            referencedRelation: "questions"
            referencedColumns: ["id"]
          },
        ]
      }
      daily_missions: {
        Row: {
          created_at: string
          description: string
          icon: string | null
          id: string
          is_active: boolean | null
          mission_type: string
          reward_coins: number | null
          reward_xp: number | null
          target_value: number
          title: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description: string
          icon?: string | null
          id?: string
          is_active?: boolean | null
          mission_type: string
          reward_coins?: number | null
          reward_xp?: number | null
          target_value?: number
          title: string
        }
        Update: {
          created_at?: string
          description?: string
          icon?: string | null
          id?: string
          is_active?: boolean | null
          mission_type?: string
          reward_coins?: number | null
          reward_xp?: number | null
          target_value?: number
          title?: string
        }
        Relationships: []
      }
      early_achievements: {
        Row: {
          active: boolean
          description: string
          icon: string
          id: string
          key: string
          name: string
          requirement_type: string
          requirement_value: number
          reward_coins: number
          reward_xp: number
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          description: string
          icon: string
          id?: string
          key: string
          name: string
          requirement_type: string
          requirement_value: number
          reward_coins?: number
          reward_xp?: number
        }
        Update: {
          active?: boolean
          description?: string
          icon?: string
          id?: string
          key?: string
          name?: string
          requirement_type?: string
          requirement_value?: number
          reward_coins?: number
          reward_xp?: number
        }
        Relationships: []
      }
      early_activity_attempts: {
        Row: {
          activity_id: string
          coins_earned: number
          correct: boolean
          created_at: string
          id: string
          question_id: string | null
          skill: string
          user_id: string
          xp_earned: number
        }
        ComputedFields: never
        Insert: {
          activity_id: string
          coins_earned?: number
          correct: boolean
          created_at?: string
          id: string
          question_id?: string | null
          skill: string
          user_id: string
          xp_earned?: number
        }
        Update: {
          activity_id?: string
          coins_earned?: number
          correct?: boolean
          created_at?: string
          id?: string
          question_id?: string | null
          skill?: string
          user_id?: string
          xp_earned?: number
        }
        Relationships: []
      }
      early_activity_progress: {
        Row: {
          activity_id: string
          attempts: number
          coins_earned: number
          completions: number
          correct_answers: number
          last_played_at: string | null
          skill: string
          user_id: string
          xp_earned: number
        }
        ComputedFields: never
        Insert: {
          activity_id: string
          attempts?: number
          coins_earned?: number
          completions?: number
          correct_answers?: number
          last_played_at?: string | null
          skill: string
          user_id: string
          xp_earned?: number
        }
        Update: {
          activity_id?: string
          attempts?: number
          coins_earned?: number
          completions?: number
          correct_answers?: number
          last_played_at?: string | null
          skill?: string
          user_id?: string
          xp_earned?: number
        }
        Relationships: []
      }
      early_collectibles: {
        Row: {
          active: boolean
          created_at: string
          description: string
          icon: string
          id: string
          model: NonNullable<Json>
          name: string
          price_coins: number
          rarity: string
          set_name: string
          unlock_rule: string | null
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          description?: string
          icon?: string
          id?: string
          model?: NonNullable<Json>
          name: string
          price_coins?: number
          rarity?: string
          set_name?: string
          unlock_rule?: string | null
        }
        Update: {
          active?: boolean
          created_at?: string
          description?: string
          icon?: string
          id?: string
          model?: NonNullable<Json>
          name?: string
          price_coins?: number
          rarity?: string
          set_name?: string
          unlock_rule?: string | null
        }
        Relationships: []
      }
      early_content_items: {
        Row: {
          active: boolean
          activity_id: string
          activity_type: string
          created_at: string
          description: string
          difficulty: number
          grade_max: number
          grade_min: number
          icon: string
          id: string
          route: string
          skill: string
          subject: string
          title: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          activity_id: string
          activity_type: string
          created_at?: string
          description: string
          difficulty?: number
          grade_max?: number
          grade_min?: number
          icon?: string
          id?: string
          route: string
          skill: string
          subject: string
          title: string
        }
        Update: {
          active?: boolean
          activity_id?: string
          activity_type?: string
          created_at?: string
          description?: string
          difficulty?: number
          grade_max?: number
          grade_min?: number
          icon?: string
          id?: string
          route?: string
          skill?: string
          subject?: string
          title?: string
        }
        Relationships: []
      }
      early_item_exposure: {
        Row: {
          item_id: string
          last_correct: boolean
          last_seen: string
          times_seen: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          item_id: string
          last_correct?: boolean
          last_seen?: string
          times_seen?: number
          user_id: string
        }
        Update: {
          item_id?: string
          last_correct?: boolean
          last_seen?: string
          times_seen?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "early_item_exposure_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "early_content_items"
            referencedColumns: ["id"]
          },
        ]
      }
      early_quiz_questions: {
        Row: {
          active: boolean
          correct_answer: string
          grade_max: number
          grade_min: number
          id: string
          skill: string
          subject: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          correct_answer: string
          grade_max: number
          grade_min: number
          id: string
          skill: string
          subject: string
        }
        Update: {
          active?: boolean
          correct_answer?: string
          grade_max?: number
          grade_min?: number
          id?: string
          skill?: string
          subject?: string
        }
        Relationships: []
      }
      early_user_achievements: {
        Row: {
          achievement_id: string
          completed: boolean
          progress: number
          unlocked_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          achievement_id: string
          completed?: boolean
          progress?: number
          unlocked_at?: string | null
          user_id: string
        }
        Update: {
          achievement_id?: string
          completed?: boolean
          progress?: number
          unlocked_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "early_user_achievements_achievement_id_fkey"
            columns: ["achievement_id"]
            isOneToOne: false
            referencedRelation: "early_achievements"
            referencedColumns: ["id"]
          },
        ]
      }
      early_user_collection: {
        Row: {
          acquired_at: string
          collectible_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          acquired_at?: string
          collectible_id: string
          user_id: string
        }
        Update: {
          acquired_at?: string
          collectible_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "early_user_collection_collectible_id_fkey"
            columns: ["collectible_id"]
            isOneToOne: false
            referencedRelation: "early_collectibles"
            referencedColumns: ["id"]
          },
        ]
      }
      early_video_resources: {
        Row: {
          active: boolean
          created_at: string
          description: string
          fallback_url: string | null
          grade_max: number
          grade_min: number
          icon: string
          id: string
          provider: string
          reviewed_at: string | null
          reviewed_by: string | null
          status: string
          subject: string
          title: string
          url: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          description: string
          fallback_url?: string | null
          grade_max?: number
          grade_min?: number
          icon?: string
          id?: string
          provider: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          subject: string
          title: string
          url: string
        }
        Update: {
          active?: boolean
          created_at?: string
          description?: string
          fallback_url?: string | null
          grade_max?: number
          grade_min?: number
          icon?: string
          id?: string
          provider?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          subject?: string
          title?: string
          url?: string
        }
        Relationships: []
      }
      early_video_views: {
        Row: {
          completed: boolean
          seconds_watched: number
          updated_at: string
          user_id: string
          video_id: string
        }
        ComputedFields: never
        Insert: {
          completed?: boolean
          seconds_watched?: number
          updated_at?: string
          user_id: string
          video_id: string
        }
        Update: {
          completed?: boolean
          seconds_watched?: number
          updated_at?: string
          user_id?: string
          video_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "early_video_views_video_id_fkey"
            columns: ["video_id"]
            isOneToOne: false
            referencedRelation: "early_video_resources"
            referencedColumns: ["id"]
          },
        ]
      }
      edge_request_rate_limits: {
        Row: {
          bucket: string
          request_count: number
          user_id: string
          window_started_at: string
        }
        ComputedFields: never
        Insert: {
          bucket: string
          request_count?: number
          user_id: string
          window_started_at?: string
        }
        Update: {
          bucket?: string
          request_count?: number
          user_id?: string
          window_started_at?: string
        }
        Relationships: []
      }
      entrance_exam_papers: {
        Row: {
          created_at: string
          ethiopian_year: number
          exam_type: string
          grade_level: number
          gregorian_year: number
          id: string
          notes: string
          source_name: string
          source_status: string
          source_url: string
          stream: string
          subject: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          ethiopian_year: number
          exam_type?: string
          grade_level?: number
          gregorian_year: number
          id?: string
          notes?: string
          source_name: string
          source_status?: string
          source_url: string
          stream?: string
          subject: string
        }
        Update: {
          created_at?: string
          ethiopian_year?: number
          exam_type?: string
          grade_level?: number
          gregorian_year?: number
          id?: string
          notes?: string
          source_name?: string
          source_status?: string
          source_url?: string
          stream?: string
          subject?: string
        }
        Relationships: []
      }
      finance_accounts: {
        Row: {
          account_type: string
          active: boolean
          created_at: string
          currency: string
          current_balance: number
          id: string
          name: string
          opening_balance: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          account_type: string
          active?: boolean
          created_at?: string
          currency?: string
          current_balance?: number
          id?: string
          name: string
          opening_balance?: number
          updated_at?: string
        }
        Update: {
          account_type?: string
          active?: boolean
          created_at?: string
          currency?: string
          current_balance?: number
          id?: string
          name?: string
          opening_balance?: number
          updated_at?: string
        }
        Relationships: []
      }
      finance_audit_log: {
        Row: {
          action: string
          actor_id: string
          created_at: string
          details: NonNullable<Json>
          entity_id: string | null
          entity_type: string
          id: string
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id: string
          created_at?: string
          details?: NonNullable<Json>
          entity_id?: string | null
          entity_type: string
          id?: string
        }
        Update: {
          action?: string
          actor_id?: string
          created_at?: string
          details?: NonNullable<Json>
          entity_id?: string | null
          entity_type?: string
          id?: string
        }
        Relationships: []
      }
      finance_budgets: {
        Row: {
          amount: number
          category_id: string | null
          created_at: string
          created_by: string
          id: string
          name: string
          notes: string | null
          period_end: string
          period_start: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          category_id?: string | null
          created_at?: string
          created_by: string
          id?: string
          name: string
          notes?: string | null
          period_end: string
          period_start: string
        }
        Update: {
          amount?: number
          category_id?: string | null
          created_at?: string
          created_by?: string
          id?: string
          name?: string
          notes?: string | null
          period_end?: string
          period_start?: string
        }
        Relationships: [
          {
            foreignKeyName: "finance_budgets_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "finance_categories"
            referencedColumns: ["id"]
          },
        ]
      }
      finance_categories: {
        Row: {
          active: boolean
          category_type: string
          created_at: string
          id: string
          name: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          category_type: string
          created_at?: string
          id?: string
          name: string
        }
        Update: {
          active?: boolean
          category_type?: string
          created_at?: string
          id?: string
          name?: string
        }
        Relationships: []
      }
      finance_invoices: {
        Row: {
          amount_paid: number
          created_at: string
          created_by: string
          currency: string
          description: string
          discount: number
          due_date: string | null
          id: string
          invoice_number: string
          notes: string | null
          status: string
          student_id: string
          subtotal: number
          total: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amount_paid?: number
          created_at?: string
          created_by: string
          currency?: string
          description: string
          discount?: number
          due_date?: string | null
          id?: string
          invoice_number: string
          notes?: string | null
          status?: string
          student_id: string
          subtotal: number
          total: number
          updated_at?: string
        }
        Update: {
          amount_paid?: number
          created_at?: string
          created_by?: string
          currency?: string
          description?: string
          discount?: number
          due_date?: string | null
          id?: string
          invoice_number?: string
          notes?: string | null
          status?: string
          student_id?: string
          subtotal?: number
          total?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "finance_invoices_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      finance_payments: {
        Row: {
          account_id: string | null
          amount: number
          created_at: string
          id: string
          invoice_id: string
          method: string
          notes: string | null
          paid_at: string
          received_by: string
          reference: string | null
        }
        ComputedFields: never
        Insert: {
          account_id?: string | null
          amount: number
          created_at?: string
          id?: string
          invoice_id: string
          method: string
          notes?: string | null
          paid_at?: string
          received_by: string
          reference?: string | null
        }
        Update: {
          account_id?: string | null
          amount?: number
          created_at?: string
          id?: string
          invoice_id?: string
          method?: string
          notes?: string | null
          paid_at?: string
          received_by?: string
          reference?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "finance_payments_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: false
            referencedRelation: "finance_accounts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "finance_payments_invoice_id_fkey"
            columns: ["invoice_id"]
            isOneToOne: false
            referencedRelation: "finance_invoices"
            referencedColumns: ["id"]
          },
        ]
      }
      finance_transactions: {
        Row: {
          account_id: string
          amount: number
          category_id: string | null
          created_at: string
          created_by: string
          currency: string
          description: string
          direction: string
          id: string
          occurred_at: string
          reference_id: string | null
          reference_type: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          account_id: string
          amount: number
          category_id?: string | null
          created_at?: string
          created_by: string
          currency?: string
          description: string
          direction: string
          id?: string
          occurred_at?: string
          reference_id?: string | null
          reference_type?: string | null
          status?: string
        }
        Update: {
          account_id?: string
          amount?: number
          category_id?: string | null
          created_at?: string
          created_by?: string
          currency?: string
          description?: string
          direction?: string
          id?: string
          occurred_at?: string
          reference_id?: string | null
          reference_type?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "finance_transactions_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: false
            referencedRelation: "finance_accounts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "finance_transactions_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "finance_categories"
            referencedColumns: ["id"]
          },
        ]
      }
      flashcards: {
        Row: {
          answer: string
          created_at: string
          created_by: string
          difficulty: string
          grade_level: number
          id: string
          is_public: boolean
          question: string
          subject: string
          topic: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          answer: string
          created_at?: string
          created_by?: string
          difficulty?: string
          grade_level?: number
          id?: string
          is_public?: boolean
          question: string
          subject: string
          topic: string
          user_id?: string | null
        }
        Update: {
          answer?: string
          created_at?: string
          created_by?: string
          difficulty?: string
          grade_level?: number
          id?: string
          is_public?: boolean
          question?: string
          subject?: string
          topic?: string
          user_id?: string | null
        }
        Relationships: []
      }
      followers: {
        Row: {
          created_at: string
          follower_id: string
          following_id: string
          id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          follower_id: string
          following_id: string
          id?: string
        }
        Update: {
          created_at?: string
          follower_id?: string
          following_id?: string
          id?: string
        }
        Relationships: []
      }
      friends: {
        Row: {
          created_at: string
          friend_id: string
          id: string
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          friend_id: string
          id?: string
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          friend_id?: string
          id?: string
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      group_messages: {
        Row: {
          attachment_url: string | null
          content: string
          created_at: string
          group_id: string
          id: string
          message_type: string
          reply_to_id: string | null
          sender_id: string
        }
        ComputedFields: never
        Insert: {
          attachment_url?: string | null
          content: string
          created_at?: string
          group_id: string
          id?: string
          message_type?: string
          reply_to_id?: string | null
          sender_id: string
        }
        Update: {
          attachment_url?: string | null
          content?: string
          created_at?: string
          group_id?: string
          id?: string
          message_type?: string
          reply_to_id?: string | null
          sender_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "group_messages_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "chat_groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "group_messages_reply_to_id_fkey"
            columns: ["reply_to_id"]
            isOneToOne: false
            referencedRelation: "group_messages"
            referencedColumns: ["id"]
          },
        ]
      }
      guardian_child_controls: {
        Row: {
          calls_enabled: boolean
          child_id: string
          direct_messages_enabled: boolean
          friend_requests_enabled: boolean
          guardian_user_id: string
          multiplayer_enabled: boolean
          profile_public: boolean
          social_enabled: boolean
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          calls_enabled?: boolean
          child_id: string
          direct_messages_enabled?: boolean
          friend_requests_enabled?: boolean
          guardian_user_id: string
          multiplayer_enabled?: boolean
          profile_public?: boolean
          social_enabled?: boolean
          updated_at?: string
        }
        Update: {
          calls_enabled?: boolean
          child_id?: string
          direct_messages_enabled?: boolean
          friend_requests_enabled?: boolean
          guardian_user_id?: string
          multiplayer_enabled?: boolean
          profile_public?: boolean
          social_enabled?: boolean
          updated_at?: string
        }
        Relationships: []
      }
      guardian_consent_requests: {
        Row: {
          child_id: string
          created_at: string
          guardian_email: string
          guardian_user_id: string | null
          id: string
          parent_attested: boolean
          reviewed_at: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          child_id: string
          created_at?: string
          guardian_email: string
          guardian_user_id?: string | null
          id?: string
          parent_attested?: boolean
          reviewed_at?: string | null
          status?: string
        }
        Update: {
          child_id?: string
          created_at?: string
          guardian_email?: string
          guardian_user_id?: string | null
          id?: string
          parent_attested?: boolean
          reviewed_at?: string | null
          status?: string
        }
        Relationships: []
      }
      highlights: {
        Row: {
          book_id: string
          created_at: string
          highlight_color: string
          id: string
          note: string | null
          page_number: number
          selected_text: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          book_id: string
          created_at?: string
          highlight_color?: string
          id?: string
          note?: string | null
          page_number?: number
          selected_text: string
          user_id: string
        }
        Update: {
          book_id?: string
          created_at?: string
          highlight_color?: string
          id?: string
          note?: string | null
          page_number?: number
          selected_text?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "highlights_book_id_fkey"
            columns: ["book_id"]
            isOneToOne: false
            referencedRelation: "library_books"
            referencedColumns: ["id"]
          },
        ]
      }
      learn_content_publications: {
        Row: {
          entity_id: string
          entity_type: string
          published_at: string
          published_by: string | null
          snapshot: NonNullable<Json>
          version: number
        }
        ComputedFields: never
        Insert: {
          entity_id: string
          entity_type: string
          published_at?: string
          published_by?: string | null
          snapshot: NonNullable<Json>
          version: number
        }
        Update: {
          entity_id?: string
          entity_type?: string
          published_at?: string
          published_by?: string | null
          snapshot?: NonNullable<Json>
          version?: number
        }
        Relationships: []
      }
      learn_content_reviews: {
        Row: {
          created_at: string
          decision: string
          entity_id: string
          entity_type: string
          id: string
          review_note: string
          reviewed_version: number
          reviewer_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          decision: string
          entity_id: string
          entity_type: string
          id?: string
          review_note?: string
          reviewed_version: number
          reviewer_id?: string
        }
        Update: {
          created_at?: string
          decision?: string
          entity_id?: string
          entity_type?: string
          id?: string
          review_note?: string
          reviewed_version?: number
          reviewer_id?: string
        }
        Relationships: []
      }
      learn_content_revisions: {
        Row: {
          change_summary: string
          changed_by: string | null
          created_at: string
          entity_id: string
          entity_type: string
          id: number
          snapshot: NonNullable<Json>
          version: number
        }
        ComputedFields: never
        Insert: {
          change_summary: string
          changed_by?: string | null
          created_at?: string
          entity_id: string
          entity_type: string
          id?: never
          snapshot: NonNullable<Json>
          version: number
        }
        Update: {
          change_summary?: string
          changed_by?: string | null
          created_at?: string
          entity_id?: string
          entity_type?: string
          id?: never
          snapshot?: NonNullable<Json>
          version?: number
        }
        Relationships: []
      }
      learn_curricula: {
        Row: {
          academic_year_label: string | null
          code: string
          created_at: string
          created_by: string | null
          grade_levels: number[]
          id: string
          name: string
          published_at: string | null
          region: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          status: string
          updated_at: string
          updated_by: string | null
          version: number
        }
        ComputedFields: never
        Insert: {
          academic_year_label?: string | null
          code: string
          created_at?: string
          created_by?: string | null
          grade_levels?: number[]
          id?: string
          name: string
          published_at?: string | null
          region?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          updated_at?: string
          updated_by?: string | null
          version?: number
        }
        Update: {
          academic_year_label?: string | null
          code?: string
          created_at?: string
          created_by?: string | null
          grade_levels?: number[]
          id?: string
          name?: string
          published_at?: string | null
          region?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          updated_at?: string
          updated_by?: string | null
          version?: number
        }
        Relationships: []
      }
      learn_lessons: {
        Row: {
          content: NonNullable<Json>
          created_at: string
          created_by: string | null
          estimated_minutes: number | null
          id: string
          learning_objectives: string[]
          published_at: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          reviewer_note: string | null
          sequence_number: number
          source_reference: string
          status: string
          title: string
          topic_id: string
          updated_at: string
          updated_by: string | null
          version: number
        }
        ComputedFields: never
        Insert: {
          content?: NonNullable<Json>
          created_at?: string
          created_by?: string | null
          estimated_minutes?: number | null
          id?: string
          learning_objectives?: string[]
          published_at?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          reviewer_note?: string | null
          sequence_number: number
          source_reference?: string
          status?: string
          title: string
          topic_id: string
          updated_at?: string
          updated_by?: string | null
          version?: number
        }
        Update: {
          content?: NonNullable<Json>
          created_at?: string
          created_by?: string | null
          estimated_minutes?: number | null
          id?: string
          learning_objectives?: string[]
          published_at?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          reviewer_note?: string | null
          sequence_number?: number
          source_reference?: string
          status?: string
          title?: string
          topic_id?: string
          updated_at?: string
          updated_by?: string | null
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "learn_lessons_topic_id_fkey"
            columns: ["topic_id"]
            isOneToOne: false
            referencedRelation: "learn_topics"
            referencedColumns: ["id"]
          },
        ]
      }
      learn_student_lesson_attempts: {
        Row: {
          attempted_at: string
          block_index: number
          id: number
          is_correct: boolean
          lesson_id: string
          lesson_version: number
          selected_option: string
          topic_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          attempted_at?: string
          block_index: number
          id?: never
          is_correct: boolean
          lesson_id: string
          lesson_version: number
          selected_option: string
          topic_id: string
          user_id: string
        }
        Update: {
          attempted_at?: string
          block_index?: number
          id?: never
          is_correct?: boolean
          lesson_id?: string
          lesson_version?: number
          selected_option?: string
          topic_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "learn_student_lesson_attempts_lesson_id_fkey"
            columns: ["lesson_id"]
            isOneToOne: false
            referencedRelation: "learn_lessons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "learn_student_lesson_attempts_topic_id_fkey"
            columns: ["topic_id"]
            isOneToOne: false
            referencedRelation: "learn_topics"
            referencedColumns: ["id"]
          },
        ]
      }
      learn_student_lesson_progress: {
        Row: {
          completed: boolean
          completed_at: string | null
          current_block: number
          last_opened_at: string
          lesson_id: string
          lesson_version: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          completed?: boolean
          completed_at?: string | null
          current_block?: number
          last_opened_at?: string
          lesson_id: string
          lesson_version: number
          user_id: string
        }
        Update: {
          completed?: boolean
          completed_at?: string | null
          current_block?: number
          last_opened_at?: string
          lesson_id?: string
          lesson_version?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "learn_student_lesson_progress_lesson_id_fkey"
            columns: ["lesson_id"]
            isOneToOne: false
            referencedRelation: "learn_lessons"
            referencedColumns: ["id"]
          },
        ]
      }
      learn_student_topic_progress: {
        Row: {
          challenge_completed: boolean
          completed_at: string | null
          lessons_completed: boolean
          topic_id: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          challenge_completed?: boolean
          completed_at?: string | null
          lessons_completed?: boolean
          topic_id: string
          updated_at?: string
          user_id: string
        }
        Update: {
          challenge_completed?: boolean
          completed_at?: string | null
          lessons_completed?: boolean
          topic_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "learn_student_topic_progress_topic_id_fkey"
            columns: ["topic_id"]
            isOneToOne: false
            referencedRelation: "learn_topics"
            referencedColumns: ["id"]
          },
        ]
      }
      learn_topics: {
        Row: {
          created_at: string
          created_by: string | null
          description: string
          id: string
          published_at: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          reviewer_note: string | null
          sequence_number: number
          source_reference: string
          status: string
          title: string
          unit_id: string
          updated_at: string
          updated_by: string | null
          version: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          description?: string
          id?: string
          published_at?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          reviewer_note?: string | null
          sequence_number: number
          source_reference?: string
          status?: string
          title: string
          unit_id: string
          updated_at?: string
          updated_by?: string | null
          version?: number
        }
        Update: {
          created_at?: string
          created_by?: string | null
          description?: string
          id?: string
          published_at?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          reviewer_note?: string | null
          sequence_number?: number
          source_reference?: string
          status?: string
          title?: string
          unit_id?: string
          updated_at?: string
          updated_by?: string | null
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "learn_topics_unit_id_fkey"
            columns: ["unit_id"]
            isOneToOne: false
            referencedRelation: "learn_units"
            referencedColumns: ["id"]
          },
        ]
      }
      learn_units: {
        Row: {
          created_at: string
          created_by: string | null
          curriculum_id: string
          description: string
          grade_level: number
          id: string
          learning_objectives: string[]
          published_at: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          reviewer_note: string | null
          sequence_number: number
          source_reference: string
          source_title: string
          source_url: string | null
          source_verification: string
          status: string
          subject: string
          title: string
          unit_code: string
          updated_at: string
          updated_by: string | null
          version: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          curriculum_id: string
          description?: string
          grade_level: number
          id?: string
          learning_objectives?: string[]
          published_at?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          reviewer_note?: string | null
          sequence_number: number
          source_reference?: string
          source_title?: string
          source_url?: string | null
          source_verification?: string
          status?: string
          subject: string
          title: string
          unit_code: string
          updated_at?: string
          updated_by?: string | null
          version?: number
        }
        Update: {
          created_at?: string
          created_by?: string | null
          curriculum_id?: string
          description?: string
          grade_level?: number
          id?: string
          learning_objectives?: string[]
          published_at?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          reviewer_note?: string | null
          sequence_number?: number
          source_reference?: string
          source_title?: string
          source_url?: string | null
          source_verification?: string
          status?: string
          subject?: string
          title?: string
          unit_code?: string
          updated_at?: string
          updated_by?: string | null
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "learn_units_curriculum_id_fkey"
            columns: ["curriculum_id"]
            isOneToOne: false
            referencedRelation: "learn_curricula"
            referencedColumns: ["id"]
          },
        ]
      }
      learning_dna: {
        Row: {
          activity_summary: NonNullable<Json>
          ai_insights: NonNullable<Json>
          created_at: string
          data_coverage: NonNullable<Json>
          id: string
          last_analyzed_at: string | null
          learning_style: string | null
          predicted_path: Json | null
          strengths: Json | null
          topic_mastery: Json | null
          updated_at: string
          user_id: string
          weaknesses: Json | null
        }
        ComputedFields: never
        Insert: {
          activity_summary?: NonNullable<Json>
          ai_insights?: NonNullable<Json>
          created_at?: string
          data_coverage?: NonNullable<Json>
          id?: string
          last_analyzed_at?: string | null
          learning_style?: string | null
          predicted_path?: Json | null
          strengths?: Json | null
          topic_mastery?: Json | null
          updated_at?: string
          user_id: string
          weaknesses?: Json | null
        }
        Update: {
          activity_summary?: NonNullable<Json>
          ai_insights?: NonNullable<Json>
          created_at?: string
          data_coverage?: NonNullable<Json>
          id?: string
          last_analyzed_at?: string | null
          learning_style?: string | null
          predicted_path?: Json | null
          strengths?: Json | null
          topic_mastery?: Json | null
          updated_at?: string
          user_id?: string
          weaknesses?: Json | null
        }
        Relationships: []
      }
      library_bookmarks: {
        Row: {
          book_id: string
          created_at: string
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          book_id: string
          created_at?: string
          id?: string
          user_id: string
        }
        Update: {
          book_id?: string
          created_at?: string
          id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "library_bookmarks_book_id_fkey"
            columns: ["book_id"]
            isOneToOne: false
            referencedRelation: "library_books"
            referencedColumns: ["id"]
          },
        ]
      }
      library_books: {
        Row: {
          author: string
          book_category: string
          created_at: string
          description: string
          download_count: number
          grade_level: number | null
          id: string
          pdf_path: string
          school_grade_label: string | null
          school_id: string | null
          school_review_status: string | null
          school_section_id: string | null
          school_teacher_membership_id: string | null
          status: string
          subject: string
          thumbnail_path: string | null
          title: string
          type: string
          updated_at: string
          uploader_id: string
          uploader_role: string
        }
        ComputedFields: never
        Insert: {
          author: string
          book_category?: string
          created_at?: string
          description?: string
          download_count?: number
          grade_level?: number | null
          id?: string
          pdf_path: string
          school_grade_label?: string | null
          school_id?: string | null
          school_review_status?: string | null
          school_section_id?: string | null
          school_teacher_membership_id?: string | null
          status?: string
          subject: string
          thumbnail_path?: string | null
          title: string
          type?: string
          updated_at?: string
          uploader_id: string
          uploader_role?: string
        }
        Update: {
          author?: string
          book_category?: string
          created_at?: string
          description?: string
          download_count?: number
          grade_level?: number | null
          id?: string
          pdf_path?: string
          school_grade_label?: string | null
          school_id?: string | null
          school_review_status?: string | null
          school_section_id?: string | null
          school_teacher_membership_id?: string | null
          status?: string
          subject?: string
          thumbnail_path?: string | null
          title?: string
          type?: string
          updated_at?: string
          uploader_id?: string
          uploader_role?: string
        }
        Relationships: [
          {
            foreignKeyName: "library_books_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "library_books_school_section_fk"
            columns: ["school_section_id", "school_id"]
            isOneToOne: false
            referencedRelation: "school_sections"
            referencedColumns: ["id", "school_id"]
          },
          {
            foreignKeyName: "library_books_school_teacher_fk"
            columns: ["school_teacher_membership_id", "school_id"]
            isOneToOne: false
            referencedRelation: "school_memberships"
            referencedColumns: ["id", "school_id"]
          },
        ]
      }
      lobby_messages: {
        Row: {
          content: string
          created_at: string
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          content: string
          created_at?: string
          id?: string
          user_id: string
        }
        Update: {
          content?: string
          created_at?: string
          id?: string
          user_id?: string
        }
        Relationships: []
      }
      messages: {
        Row: {
          content: string
          created_at: string
          id: string
          read: boolean | null
          receiver_id: string
          sender_id: string
        }
        ComputedFields: never
        Insert: {
          content: string
          created_at?: string
          id?: string
          read?: boolean | null
          receiver_id: string
          sender_id: string
        }
        Update: {
          content?: string
          created_at?: string
          id?: string
          read?: boolean | null
          receiver_id?: string
          sender_id?: string
        }
        Relationships: []
      }
      moderation_actions: {
        Row: {
          action: string
          actor_id: string | null
          created_at: string
          id: string
          reason: string | null
          report_id: string | null
          target_id: string
          target_type: string
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id?: string | null
          created_at?: string
          id?: string
          reason?: string | null
          report_id?: string | null
          target_id: string
          target_type: string
        }
        Update: {
          action?: string
          actor_id?: string | null
          created_at?: string
          id?: string
          reason?: string | null
          report_id?: string | null
          target_id?: string
          target_type?: string
        }
        Relationships: [
          {
            foreignKeyName: "moderation_actions_report_id_fkey"
            columns: ["report_id"]
            isOneToOne: false
            referencedRelation: "reports"
            referencedColumns: ["id"]
          },
        ]
      }
      moderation_content_archive: {
        Row: {
          content_snapshot: NonNullable<Json>
          id: string
          removed_at: string
          removed_by: string | null
          report_id: string
          target_id: string
          target_type: string
        }
        ComputedFields: never
        Insert: {
          content_snapshot: NonNullable<Json>
          id?: string
          removed_at?: string
          removed_by?: string | null
          report_id: string
          target_id: string
          target_type: string
        }
        Update: {
          content_snapshot?: NonNullable<Json>
          id?: string
          removed_at?: string
          removed_by?: string | null
          report_id?: string
          target_id?: string
          target_type?: string
        }
        Relationships: [
          {
            foreignKeyName: "moderation_content_archive_report_id_fkey"
            columns: ["report_id"]
            isOneToOne: true
            referencedRelation: "reports"
            referencedColumns: ["id"]
          },
        ]
      }
      multiplayer_invites: {
        Row: {
          created_at: string
          expires_at: string
          id: string
          receiver_id: string
          responded_at: string | null
          room_id: string | null
          sender_id: string
          status: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          expires_at?: string
          id?: string
          receiver_id: string
          responded_at?: string | null
          room_id?: string | null
          sender_id: string
          status?: string
        }
        Update: {
          created_at?: string
          expires_at?: string
          id?: string
          receiver_id?: string
          responded_at?: string | null
          room_id?: string | null
          sender_id?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "multiplayer_invites_room_id_fkey"
            columns: ["room_id"]
            isOneToOne: false
            referencedRelation: "multiplayer_rooms"
            referencedColumns: ["id"]
          },
        ]
      }
      multiplayer_match_results: {
        Row: {
          accuracy: number
          answered_questions: number
          coins_earned: number
          correct_answers: number
          created_at: string
          id: string
          placement: number
          player_count: number
          room_id: string
          score: number
          total_questions: number
          user_id: string
          xp_earned: number
        }
        ComputedFields: never
        Insert: {
          accuracy?: number
          answered_questions?: number
          coins_earned?: number
          correct_answers?: number
          created_at?: string
          id?: string
          placement: number
          player_count: number
          room_id: string
          score?: number
          total_questions?: number
          user_id: string
          xp_earned?: number
        }
        Update: {
          accuracy?: number
          answered_questions?: number
          coins_earned?: number
          correct_answers?: number
          created_at?: string
          id?: string
          placement?: number
          player_count?: number
          room_id?: string
          score?: number
          total_questions?: number
          user_id?: string
          xp_earned?: number
        }
        Relationships: [
          {
            foreignKeyName: "multiplayer_match_results_room_id_fkey"
            columns: ["room_id"]
            isOneToOne: false
            referencedRelation: "multiplayer_rooms"
            referencedColumns: ["id"]
          },
        ]
      }
      multiplayer_ranked_stats: {
        Row: {
          matches_played: number
          podiums: number
          total_points: number
          updated_at: string
          user_id: string
          wins: number
        }
        ComputedFields: never
        Insert: {
          matches_played?: number
          podiums?: number
          total_points?: number
          updated_at?: string
          user_id: string
          wins?: number
        }
        Update: {
          matches_played?: number
          podiums?: number
          total_points?: number
          updated_at?: string
          user_id?: string
          wins?: number
        }
        Relationships: []
      }
      multiplayer_room_secrets: {
        Row: {
          created_at: string
          password_hash: string
          room_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          password_hash: string
          room_id: string
        }
        Update: {
          created_at?: string
          password_hash?: string
          room_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "multiplayer_room_secrets_room_id_fkey"
            columns: ["room_id"]
            isOneToOne: true
            referencedRelation: "multiplayer_rooms"
            referencedColumns: ["id"]
          },
        ]
      }
      multiplayer_rooms: {
        Row: {
          created_at: string
          current_question: number | null
          difficulty: string | null
          finished_at: string | null
          game_mode: string | null
          has_password: boolean
          host_id: string
          id: string
          max_players: number
          name: string
          question_count: number | null
          started_at: string | null
          status: string
          subject: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          current_question?: number | null
          difficulty?: string | null
          finished_at?: string | null
          game_mode?: string | null
          has_password?: boolean
          host_id: string
          id?: string
          max_players?: number
          name: string
          question_count?: number | null
          started_at?: string | null
          status?: string
          subject?: string | null
        }
        Update: {
          created_at?: string
          current_question?: number | null
          difficulty?: string | null
          finished_at?: string | null
          game_mode?: string | null
          has_password?: boolean
          host_id?: string
          id?: string
          max_players?: number
          name?: string
          question_count?: number | null
          started_at?: string | null
          status?: string
          subject?: string | null
        }
        Relationships: []
      }
      notification_devices: {
        Row: {
          app_version: string | null
          created_at: string
          enabled: boolean
          id: string
          last_seen_at: string
          platform: string
          token: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          app_version?: string | null
          created_at?: string
          enabled?: boolean
          id?: string
          last_seen_at?: string
          platform?: string
          token: string
          updated_at?: string
          user_id: string
        }
        Update: {
          app_version?: string | null
          created_at?: string
          enabled?: boolean
          id?: string
          last_seen_at?: string
          platform?: string
          token?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      notification_events: {
        Row: {
          archived_at: string | null
          body: string
          created_at: string
          data: NonNullable<Json>
          delivered_at: string | null
          id: string
          kind: string
          read_at: string | null
          title: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          archived_at?: string | null
          body: string
          created_at?: string
          data?: NonNullable<Json>
          delivered_at?: string | null
          id?: string
          kind: string
          read_at?: string | null
          title: string
          user_id: string
        }
        Update: {
          archived_at?: string | null
          body?: string
          created_at?: string
          data?: NonNullable<Json>
          delivered_at?: string | null
          id?: string
          kind?: string
          read_at?: string | null
          title?: string
          user_id?: string
        }
        Relationships: []
      }
      notification_preferences: {
        Row: {
          achievements: boolean
          daily_reminders: boolean
          enabled: boolean
          game_invites: boolean
          new_content: boolean
          quiet_end: string
          quiet_hours_enabled: boolean
          quiet_start: string
          reminder_hour: number
          social: boolean
          streaks: boolean
          study_reminders: boolean
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          achievements?: boolean
          daily_reminders?: boolean
          enabled?: boolean
          game_invites?: boolean
          new_content?: boolean
          quiet_end?: string
          quiet_hours_enabled?: boolean
          quiet_start?: string
          reminder_hour?: number
          social?: boolean
          streaks?: boolean
          study_reminders?: boolean
          updated_at?: string
          user_id: string
        }
        Update: {
          achievements?: boolean
          daily_reminders?: boolean
          enabled?: boolean
          game_invites?: boolean
          new_content?: boolean
          quiet_end?: string
          quiet_hours_enabled?: boolean
          quiet_start?: string
          reminder_hour?: number
          social?: boolean
          streaks?: boolean
          study_reminders?: boolean
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      npc_settings: {
        Row: {
          accuracy_percent: number | null
          answer_speed_ms: number | null
          difficulty: string
          id: string
          intelligence_scaling: boolean | null
          updated_at: string | null
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          accuracy_percent?: number | null
          answer_speed_ms?: number | null
          difficulty?: string
          id?: string
          intelligence_scaling?: boolean | null
          updated_at?: string | null
          updated_by?: string | null
        }
        Update: {
          accuracy_percent?: number | null
          answer_speed_ms?: number | null
          difficulty?: string
          id?: string
          intelligence_scaling?: boolean | null
          updated_at?: string | null
          updated_by?: string | null
        }
        Relationships: []
      }
      parent_goals: {
        Row: {
          bedtime_hour: number | null
          daily_study_minutes: number
          daily_xp_target: number
          student_id: string
          updated_at: string
          weekly_quiz_target: number
        }
        ComputedFields: never
        Insert: {
          bedtime_hour?: number | null
          daily_study_minutes?: number
          daily_xp_target?: number
          student_id: string
          updated_at?: string
          weekly_quiz_target?: number
        }
        Update: {
          bedtime_hour?: number | null
          daily_study_minutes?: number
          daily_xp_target?: number
          student_id?: string
          updated_at?: string
          weekly_quiz_target?: number
        }
        Relationships: []
      }
      parent_links: {
        Row: {
          created_at: string
          id: string
          link_code: string
          linked_at: string | null
          parent_id: string
          status: string
          student_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          link_code: string
          linked_at?: string | null
          parent_id: string
          status?: string
          student_id: string
        }
        Update: {
          created_at?: string
          id?: string
          link_code?: string
          linked_at?: string | null
          parent_id?: string
          status?: string
          student_id?: string
        }
        Relationships: []
      }
      parent_messages: {
        Row: {
          created_at: string
          emoji: string | null
          id: string
          message: string
          read: boolean
          student_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          emoji?: string | null
          id?: string
          message: string
          read?: boolean
          student_id: string
        }
        Update: {
          created_at?: string
          emoji?: string | null
          id?: string
          message?: string
          read?: boolean
          student_id?: string
        }
        Relationships: []
      }
      parent_notifications: {
        Row: {
          created_at: string
          id: string
          message: string
          notification_type: string
          parent_id: string
          read: boolean | null
          student_id: string
          title: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          message: string
          notification_type: string
          parent_id: string
          read?: boolean | null
          student_id: string
          title: string
        }
        Update: {
          created_at?: string
          id?: string
          message?: string
          notification_type?: string
          parent_id?: string
          read?: boolean | null
          student_id?: string
          title?: string
        }
        Relationships: []
      }
      parent_tasks: {
        Row: {
          created_at: string
          created_by: string
          deadline: string | null
          description: string | null
          id: string
          is_required: boolean
          status: string
          student_id: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string
          deadline?: string | null
          description?: string | null
          id?: string
          is_required?: boolean
          status?: string
          student_id: string
          title: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string
          deadline?: string | null
          description?: string | null
          id?: string
          is_required?: boolean
          status?: string
          student_id?: string
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      platform_health_snapshots: {
        Row: {
          checked_at: string
          checked_by: string
          checks: NonNullable<Json>
          id: number
          overall_status: string
        }
        ComputedFields: never
        Insert: {
          checked_at?: string
          checked_by: string
          checks: NonNullable<Json>
          id?: never
          overall_status: string
        }
        Update: {
          checked_at?: string
          checked_by?: string
          checks?: NonNullable<Json>
          id?: never
          overall_status?: string
        }
        Relationships: []
      }
      platform_incidents: {
        Row: {
          affected_service: string
          created_at: string
          description: string
          id: string
          opened_by: string
          resolution_note: string | null
          resolved_at: string | null
          resolved_by: string | null
          severity: string
          source: string
          status: string
          title: string
          updated_at: string
          updated_by: string
        }
        ComputedFields: never
        Insert: {
          affected_service?: string
          created_at?: string
          description: string
          id?: string
          opened_by: string
          resolution_note?: string | null
          resolved_at?: string | null
          resolved_by?: string | null
          severity: string
          source?: string
          status?: string
          title: string
          updated_at?: string
          updated_by: string
        }
        Update: {
          affected_service?: string
          created_at?: string
          description?: string
          id?: string
          opened_by?: string
          resolution_note?: string | null
          resolved_at?: string | null
          resolved_by?: string | null
          severity?: string
          source?: string
          status?: string
          title?: string
          updated_at?: string
          updated_by?: string
        }
        Relationships: []
      }
      platform_maintenance_windows: {
        Row: {
          affected_services: string[]
          created_at: string
          created_by: string
          description: string
          ends_at: string
          id: string
          starts_at: string
          status: string
          title: string
          updated_at: string
          updated_by: string
        }
        ComputedFields: never
        Insert: {
          affected_services?: string[]
          created_at?: string
          created_by: string
          description: string
          ends_at: string
          id?: string
          starts_at: string
          status?: string
          title: string
          updated_at?: string
          updated_by: string
        }
        Update: {
          affected_services?: string[]
          created_at?: string
          created_by?: string
          description?: string
          ends_at?: string
          id?: string
          starts_at?: string
          status?: string
          title?: string
          updated_at?: string
          updated_by?: string
        }
        Relationships: []
      }
      platform_settings: {
        Row: {
          setting_key: string
          setting_value: NonNullable<Json>
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          setting_key: string
          setting_value?: NonNullable<Json>
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          setting_key?: string
          setting_value?: NonNullable<Json>
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      profile_privacy_settings: {
        Row: {
          activity_history_enabled: boolean
          allow_friend_requests: boolean
          allow_messages: boolean
          hide_stats: boolean
          is_public: boolean
          notifications_enabled: boolean
          show_online_status: boolean
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          activity_history_enabled?: boolean
          allow_friend_requests?: boolean
          allow_messages?: boolean
          hide_stats?: boolean
          is_public?: boolean
          notifications_enabled?: boolean
          show_online_status?: boolean
          updated_at?: string
          user_id: string
        }
        Update: {
          activity_history_enabled?: boolean
          allow_friend_requests?: boolean
          allow_messages?: boolean
          hide_stats?: boolean
          is_public?: boolean
          notifications_enabled?: boolean
          show_online_status?: boolean
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "profile_privacy_settings_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          account_status: string
          age: number | null
          avatar: string | null
          avatar_config: Json | null
          badges: string[] | null
          consent_at: string | null
          created_at: string
          education_level: string | null
          gender: string | null
          grade: string | null
          guardian_consent: boolean
          guardian_consent_status: string
          guardian_email: string | null
          guardian_user_id: string | null
          id: string
          language: string | null
          level: number
          name: string
          rank: string | null
          season_xp: number
          total_study_time: number
          updated_at: string
          username: string | null
          xp: number
        }
        ComputedFields: never
        Insert: {
          account_status?: string
          age?: number | null
          avatar?: string | null
          avatar_config?: Json | null
          badges?: string[] | null
          consent_at?: string | null
          created_at?: string
          education_level?: string | null
          gender?: string | null
          grade?: string | null
          guardian_consent?: boolean
          guardian_consent_status?: string
          guardian_email?: string | null
          guardian_user_id?: string | null
          id: string
          language?: string | null
          level?: number
          name: string
          rank?: string | null
          season_xp?: number
          total_study_time?: number
          updated_at?: string
          username?: string | null
          xp?: number
        }
        Update: {
          account_status?: string
          age?: number | null
          avatar?: string | null
          avatar_config?: Json | null
          badges?: string[] | null
          consent_at?: string | null
          created_at?: string
          education_level?: string | null
          gender?: string | null
          grade?: string | null
          guardian_consent?: boolean
          guardian_consent_status?: string
          guardian_email?: string | null
          guardian_user_id?: string | null
          id?: string
          language?: string | null
          level?: number
          name?: string
          rank?: string | null
          season_xp?: number
          total_study_time?: number
          updated_at?: string
          username?: string | null
          xp?: number
        }
        Relationships: []
      }
      question_attempts: {
        Row: {
          attempt_number: number
          confidence_level: number | null
          created_at: string
          id: string
          is_correct: boolean
          question_id: string
          quiz_id: string
          selected_answer: string
          time_taken_seconds: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          attempt_number?: number
          confidence_level?: number | null
          created_at?: string
          id?: string
          is_correct: boolean
          question_id: string
          quiz_id: string
          selected_answer: string
          time_taken_seconds: number
          user_id: string
        }
        Update: {
          attempt_number?: number
          confidence_level?: number | null
          created_at?: string
          id?: string
          is_correct?: boolean
          question_id?: string
          quiz_id?: string
          selected_answer?: string
          time_taken_seconds?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "question_attempts_question_id_fkey"
            columns: ["question_id"]
            isOneToOne: false
            referencedRelation: "questions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "question_attempts_quiz_id_fkey"
            columns: ["quiz_id"]
            isOneToOne: false
            referencedRelation: "quizzes"
            referencedColumns: ["id"]
          },
        ]
      }
      questions: {
        Row: {
          correct_answer: string
          created_at: string | null
          difficulty: string | null
          explanation: string | null
          grade: string | null
          id: string
          option_a: string | null
          option_b: string | null
          option_c: string | null
          option_d: string | null
          options: Json | null
          order_index: number | null
          points: number | null
          question_text: string
          question_type: string | null
          quiz_id: string
          subject: string | null
          topic: string | null
        }
        ComputedFields: never
        Insert: {
          correct_answer: string
          created_at?: string | null
          difficulty?: string | null
          explanation?: string | null
          grade?: string | null
          id?: string
          option_a?: string | null
          option_b?: string | null
          option_c?: string | null
          option_d?: string | null
          options?: Json | null
          order_index?: number | null
          points?: number | null
          question_text: string
          question_type?: string | null
          quiz_id: string
          subject?: string | null
          topic?: string | null
        }
        Update: {
          correct_answer?: string
          created_at?: string | null
          difficulty?: string | null
          explanation?: string | null
          grade?: string | null
          id?: string
          option_a?: string | null
          option_b?: string | null
          option_c?: string | null
          option_d?: string | null
          options?: Json | null
          order_index?: number | null
          points?: number | null
          question_text?: string
          question_type?: string | null
          quiz_id?: string
          subject?: string | null
          topic?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "questions_quiz_id_fkey"
            columns: ["quiz_id"]
            isOneToOne: false
            referencedRelation: "quizzes"
            referencedColumns: ["id"]
          },
        ]
      }
      quiz_assignments: {
        Row: {
          assigned_by: string
          class_id: string | null
          created_at: string | null
          due_date: string | null
          id: string
          is_mandatory: boolean | null
          quiz_id: string
          student_id: string | null
        }
        ComputedFields: never
        Insert: {
          assigned_by: string
          class_id?: string | null
          created_at?: string | null
          due_date?: string | null
          id?: string
          is_mandatory?: boolean | null
          quiz_id: string
          student_id?: string | null
        }
        Update: {
          assigned_by?: string
          class_id?: string | null
          created_at?: string | null
          due_date?: string | null
          id?: string
          is_mandatory?: boolean | null
          quiz_id?: string
          student_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "quiz_assignments_class_id_fkey"
            columns: ["class_id"]
            isOneToOne: false
            referencedRelation: "classes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quiz_assignments_quiz_id_fkey"
            columns: ["quiz_id"]
            isOneToOne: false
            referencedRelation: "quizzes"
            referencedColumns: ["id"]
          },
        ]
      }
      quiz_results: {
        Row: {
          answers: Json | null
          claimed: boolean
          completed_at: string | null
          correct_answers: number
          exam_type: string | null
          id: string
          quiz_id: string
          score: number
          student_id: string
          subject: string | null
          submission_id: string | null
          time_taken: number | null
          total_questions: number
          xp_earned: number | null
        }
        ComputedFields: never
        Insert: {
          answers?: Json | null
          claimed?: boolean
          completed_at?: string | null
          correct_answers: number
          exam_type?: string | null
          id?: string
          quiz_id: string
          score: number
          student_id: string
          subject?: string | null
          submission_id?: string | null
          time_taken?: number | null
          total_questions: number
          xp_earned?: number | null
        }
        Update: {
          answers?: Json | null
          claimed?: boolean
          completed_at?: string | null
          correct_answers?: number
          exam_type?: string | null
          id?: string
          quiz_id?: string
          score?: number
          student_id?: string
          subject?: string | null
          submission_id?: string | null
          time_taken?: number | null
          total_questions?: number
          xp_earned?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "quiz_results_quiz_id_fkey"
            columns: ["quiz_id"]
            isOneToOne: false
            referencedRelation: "quizzes"
            referencedColumns: ["id"]
          },
        ]
      }
      quizzes: {
        Row: {
          approved_at: string | null
          approved_by: string | null
          created_at: string | null
          created_by: string
          description: string | null
          difficulty: string | null
          exam_type: string
          grade: string | null
          id: string
          is_approved: boolean | null
          is_public: boolean | null
          level_max: number | null
          level_min: number | null
          school_id: string | null
          school_review_feedback: string | null
          school_review_status: string | null
          school_section_id: string | null
          school_teacher_membership_id: string | null
          source_kind: string
          source_name: string | null
          source_url: string | null
          source_verification_status: string
          source_year: number | null
          subject: string
          time_limit: number | null
          title: string
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          approved_at?: string | null
          approved_by?: string | null
          created_at?: string | null
          created_by: string
          description?: string | null
          difficulty?: string | null
          exam_type?: string
          grade?: string | null
          id?: string
          is_approved?: boolean | null
          is_public?: boolean | null
          level_max?: number | null
          level_min?: number | null
          school_id?: string | null
          school_review_feedback?: string | null
          school_review_status?: string | null
          school_section_id?: string | null
          school_teacher_membership_id?: string | null
          source_kind?: string
          source_name?: string | null
          source_url?: string | null
          source_verification_status?: string
          source_year?: number | null
          subject: string
          time_limit?: number | null
          title: string
          updated_at?: string | null
        }
        Update: {
          approved_at?: string | null
          approved_by?: string | null
          created_at?: string | null
          created_by?: string
          description?: string | null
          difficulty?: string | null
          exam_type?: string
          grade?: string | null
          id?: string
          is_approved?: boolean | null
          is_public?: boolean | null
          level_max?: number | null
          level_min?: number | null
          school_id?: string | null
          school_review_feedback?: string | null
          school_review_status?: string | null
          school_section_id?: string | null
          school_teacher_membership_id?: string | null
          source_kind?: string
          source_name?: string | null
          source_url?: string | null
          source_verification_status?: string
          source_year?: number | null
          subject?: string
          time_limit?: number | null
          title?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "quizzes_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quizzes_school_section_fk"
            columns: ["school_section_id", "school_id"]
            isOneToOne: false
            referencedRelation: "school_sections"
            referencedColumns: ["id", "school_id"]
          },
          {
            foreignKeyName: "quizzes_school_teacher_fk"
            columns: ["school_teacher_membership_id", "school_id"]
            isOneToOne: false
            referencedRelation: "school_memberships"
            referencedColumns: ["id", "school_id"]
          },
        ]
      }
      reading_progress: {
        Row: {
          book_id: string
          completion_percent: number
          id: string
          last_page: number
          time_spent_seconds: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          book_id: string
          completion_percent?: number
          id?: string
          last_page?: number
          time_spent_seconds?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          book_id?: string
          completion_percent?: number
          id?: string
          last_page?: number
          time_spent_seconds?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "reading_progress_book_id_fkey"
            columns: ["book_id"]
            isOneToOne: false
            referencedRelation: "library_books"
            referencedColumns: ["id"]
          },
        ]
      }
      reports: {
        Row: {
          created_at: string
          description: string | null
          id: string
          reason: string
          reported_id: string
          reported_type: string
          reporter_id: string
          reviewed_at: string | null
          reviewed_by: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          id?: string
          reason: string
          reported_id: string
          reported_type: string
          reporter_id: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: string
          reason?: string
          reported_id?: string
          reported_type?: string
          reporter_id?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
        }
        Relationships: []
      }
      revision_schedule: {
        Row: {
          created_at: string
          difficulty_rating: number | null
          id: string
          last_reviewed_at: string | null
          question_id: string
          scheduled_for: string
          status: string
          times_reviewed: number | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          difficulty_rating?: number | null
          id?: string
          last_reviewed_at?: string | null
          question_id: string
          scheduled_for: string
          status?: string
          times_reviewed?: number | null
          user_id: string
        }
        Update: {
          created_at?: string
          difficulty_rating?: number | null
          id?: string
          last_reviewed_at?: string | null
          question_id?: string
          scheduled_for?: string
          status?: string
          times_reviewed?: number | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "revision_schedule_question_id_fkey"
            columns: ["question_id"]
            isOneToOne: false
            referencedRelation: "questions"
            referencedColumns: ["id"]
          },
        ]
      }
      room_answers: {
        Row: {
          answer: string
          created_at: string
          id: string
          is_correct: boolean
          points: number
          question_id: string
          room_id: string
          time_used: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          answer: string
          created_at?: string
          id?: string
          is_correct?: boolean
          points?: number
          question_id: string
          room_id: string
          time_used?: number
          user_id: string
        }
        Update: {
          answer?: string
          created_at?: string
          id?: string
          is_correct?: boolean
          points?: number
          question_id?: string
          room_id?: string
          time_used?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "room_answers_question_id_fkey"
            columns: ["question_id"]
            isOneToOne: false
            referencedRelation: "questions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "room_answers_room_id_fkey"
            columns: ["room_id"]
            isOneToOne: false
            referencedRelation: "multiplayer_rooms"
            referencedColumns: ["id"]
          },
        ]
      }
      room_chat_messages: {
        Row: {
          content: string
          created_at: string
          id: string
          room_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          content: string
          created_at?: string
          id?: string
          room_id: string
          user_id: string
        }
        Update: {
          content?: string
          created_at?: string
          id?: string
          room_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "room_chat_messages_room_id_fkey"
            columns: ["room_id"]
            isOneToOne: false
            referencedRelation: "multiplayer_rooms"
            referencedColumns: ["id"]
          },
        ]
      }
      room_players: {
        Row: {
          answered_count: number
          completed_at: string | null
          correct_count: number
          current_question_index: number
          id: string
          is_ready: boolean | null
          joined_at: string
          question_started_at: string | null
          room_id: string
          score: number | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          answered_count?: number
          completed_at?: string | null
          correct_count?: number
          current_question_index?: number
          id?: string
          is_ready?: boolean | null
          joined_at?: string
          question_started_at?: string | null
          room_id: string
          score?: number | null
          user_id: string
        }
        Update: {
          answered_count?: number
          completed_at?: string | null
          correct_count?: number
          current_question_index?: number
          id?: string
          is_ready?: boolean | null
          joined_at?: string
          question_started_at?: string | null
          room_id?: string
          score?: number | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "room_players_room_id_fkey"
            columns: ["room_id"]
            isOneToOne: false
            referencedRelation: "multiplayer_rooms"
            referencedColumns: ["id"]
          },
        ]
      }
      room_questions: {
        Row: {
          id: string
          order_index: number
          question_id: string
          room_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          order_index?: number
          question_id: string
          room_id: string
        }
        Update: {
          id?: string
          order_index?: number
          question_id?: string
          room_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "room_questions_question_id_fkey"
            columns: ["question_id"]
            isOneToOne: false
            referencedRelation: "questions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "room_questions_room_id_fkey"
            columns: ["room_id"]
            isOneToOne: false
            referencedRelation: "multiplayer_rooms"
            referencedColumns: ["id"]
          },
        ]
      }
      room_state: {
        Row: {
          current_question_id: string | null
          question_ends_at: string | null
          question_index: number
          question_started_at: string | null
          room_id: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          current_question_id?: string | null
          question_ends_at?: string | null
          question_index?: number
          question_started_at?: string | null
          room_id: string
          status?: string
          updated_at?: string
        }
        Update: {
          current_question_id?: string | null
          question_ends_at?: string | null
          question_index?: number
          question_started_at?: string | null
          room_id?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "room_state_room_id_fkey"
            columns: ["room_id"]
            isOneToOne: true
            referencedRelation: "multiplayer_rooms"
            referencedColumns: ["id"]
          },
        ]
      }
      saved_posts: {
        Row: {
          created_at: string
          id: string
          post_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          post_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          post_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "saved_posts_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "social_posts"
            referencedColumns: ["id"]
          },
        ]
      }
      school_academic_event_events: {
        Row: {
          academic_event_id: string
          actor_membership_id: string
          created_at: string
          event_type: string
          id: string
          new_snapshot: NonNullable<Json>
          previous_snapshot: Json | null
          school_id: string
        }
        ComputedFields: never
        Insert: {
          academic_event_id: string
          actor_membership_id: string
          created_at?: string
          event_type: string
          id?: string
          new_snapshot: NonNullable<Json>
          previous_snapshot?: Json | null
          school_id: string
        }
        Update: {
          academic_event_id?: string
          actor_membership_id?: string
          created_at?: string
          event_type?: string
          id?: string
          new_snapshot?: NonNullable<Json>
          previous_snapshot?: Json | null
          school_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "school_academic_event_audit_actor_school_fk"
            columns: ["actor_membership_id", "school_id"]
            isOneToOne: false
            referencedRelation: "school_memberships"
            referencedColumns: ["id", "school_id"]
          },
          {
            foreignKeyName: "school_academic_event_events_academic_event_id_fkey"
            columns: ["academic_event_id"]
            isOneToOne: false
            referencedRelation: "school_academic_events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "school_academic_event_events_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      school_academic_events: {
        Row: {
          academic_year_id: string
          created_at: string
          created_by_membership_id: string
          description: string
          division_scopes: string[]
          ends_at: string
          event_type: string
          grade_labels: string[]
          id: string
          question_count: number | null
          registration_closes_at: string | null
          registration_opens_at: string | null
          rules: string
          school_id: string
          starts_at: string
          status: string
          subject_name: string
          title: string
          updated_at: string
          updated_by_membership_id: string
        }
        ComputedFields: never
        Insert: {
          academic_year_id: string
          created_at?: string
          created_by_membership_id: string
          description?: string
          division_scopes: string[]
          ends_at: string
          event_type: string
          grade_labels: string[]
          id?: string
          question_count?: number | null
          registration_closes_at?: string | null
          registration_opens_at?: string | null
          rules?: string
          school_id: string
          starts_at: string
          status?: string
          subject_name?: string
          title: string
          updated_at?: string
          updated_by_membership_id: string
        }
        Update: {
          academic_year_id?: string
          created_at?: string
          created_by_membership_id?: string
          description?: string
          division_scopes?: string[]
          ends_at?: string
          event_type?: string
          grade_labels?: string[]
          id?: string
          question_count?: number | null
          registration_closes_at?: string | null
          registration_opens_at?: string | null
          rules?: string
          school_id?: string
          starts_at?: string
          status?: string
          subject_name?: string
          title?: string
          updated_at?: string
          updated_by_membership_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "school_academic_events_creator_school_fk"
            columns: ["created_by_membership_id", "school_id"]
            isOneToOne: false
            referencedRelation: "school_memberships"
            referencedColumns: ["id", "school_id"]
          },
          {
            foreignKeyName: "school_academic_events_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "school_academic_events_updater_school_fk"
            columns: ["updated_by_membership_id", "school_id"]
            isOneToOne: false
            referencedRelation: "school_memberships"
            referencedColumns: ["id", "school_id"]
          },
          {
            foreignKeyName: "school_academic_events_year_school_fk"
            columns: ["academic_year_id", "school_id"]
            isOneToOne: false
            referencedRelation: "school_academic_years"
            referencedColumns: ["id", "school_id"]
          },
        ]
      }
      school_academic_intervention_events: {
        Row: {
          actor_membership_id: string | null
          created_at: string
          id: string
          intervention_id: string
          new_status: string
          previous_status: string | null
          reason: string
          school_id: string
        }
        ComputedFields: never
        Insert: {
          actor_membership_id?: string | null
          created_at?: string
          id?: string
          intervention_id: string
          new_status: string
          previous_status?: string | null
          reason: string
          school_id: string
        }
        Update: {
          actor_membership_id?: string | null
          created_at?: string
          id?: string
          intervention_id?: string
          new_status?: string
          previous_status?: string | null
          reason?: string
          school_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "school_academic_intervention_events_intervention_id_fkey"
            columns: ["intervention_id"]
            isOneToOne: false
            referencedRelation: "school_academic_interventions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "school_academic_intervention_events_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      school_academic_interventions: {
        Row: {
          academic_year_id: string
          action_plan: string
          category: string
          concern: string
          created_at: string
          created_by_membership_id: string
          id: string
          outcome: string
          resolved_at: string | null
          school_id: string
          section_id: string
          status: string
          student_membership_id: string
          subject_name: string
          target_date: string | null
          updated_at: string
          updated_by_membership_id: string | null
        }
        ComputedFields: never
        Insert: {
          academic_year_id: string
          action_plan: string
          category: string
          concern: string
          created_at?: string
          created_by_membership_id: string
          id?: string
          outcome?: string
          resolved_at?: string | null
          school_id: string
          section_id: string
          status?: string
          student_membership_id: string
          subject_name: string
          target_date?: string | null
          updated_at?: string
          updated_by_membership_id?: string | null
        }
        Update: {
          academic_year_id?: string
          action_plan?: string
          category?: string
          concern?: string
          created_at?: string
          created_by_membership_id?: string
          id?: string
          outcome?: string
          resolved_at?: string | null
          school_id?: string
          section_id?: string
          status?: string
          student_membership_id?: string
          subject_name?: string
          target_date?: string | null
          updated_at?: string
          updated_by_membership_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "school_academic_intervention_creator_school_fk"
            columns: ["created_by_membership_id", "school_id"]
            isOneToOne: false
            referencedRelation: "school_memberships"
            referencedColumns: ["id", "school_id"]
          },
          {
            foreignKeyName: "school_academic_intervention_section_school_fk"
            columns: ["section_id", "school_id"]
            isOneToOne: false
            referencedRelation: "school_sections"
            referencedColumns: ["id", "school_id"]
          },
          {
            foreignKeyName: "school_academic_intervention_student_school_fk"
            columns: ["student_membership_id", "school_id"]
            isOneToOne: false
            referencedRelation: "school_memberships"
            referencedColumns: ["id", "school_id"]
          },
          {
            foreignKeyName: "school_academic_intervention_year_school_fk"
            columns: ["academic_year_id", "school_id"]
            isOneToOne: false
            referencedRelation: "school_academic_years"
            referencedColumns: ["id", "school_id"]
          },
          {
            foreignKeyName: "school_academic_interventions_academic_year_id_fkey"
            columns: ["academic_year_id"]
            isOneToOne: false
            referencedRelation: "school_academic_years"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "school_academic_interventions_created_by_membership_id_fkey"
            columns: ["created_by_membership_id"]
            isOneToOne: false
            referencedRelation: "school_memberships"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "school_academic_interventions_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "school_academic_interventions_section_id_fkey"
            columns: ["section_id"]
            isOneToOne: false
            referencedRelation: "school_sections"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "school_academic_interventions_student_membership_id_fkey"
            columns: ["student_membership_id"]
            isOneToOne: false
            referencedRelation: "school_memberships"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "school_academic_interventions_updated_by_membership_id_fkey"
            columns: ["updated_by_membership_id"]
            isOneToOne: false
            referencedRelation: "school_memberships"
            referencedColumns: ["id"]
          },
        ]
      }
      school_academic_years: {
        Row: {
          created_at: string
          ends_on: string
          id: string
          is_current: boolean
          name: string
          school_id: string
          starts_on: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          ends_on: string
          id?: string
          is_current?: boolean
          name: string
          school_id: string
          starts_on: string
        }
        Update: {
          created_at?: string
          ends_on?: string
          id?: string
          is_current?: boolean
          name?: string
          school_id?: string
          starts_on?: string
        }
        Relationships: [
          {
            foreignKeyName: "school_academic_years_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      school_announcement_reads: {
        Row: {
          announcement_id: string
          id: string
          membership_id: string
          read_at: string
          school_id: string
        }
        ComputedFields: never
        Insert: {
          announcement_id: string
          id?: string
          membership_id: string
          read_at?: string
          school_id: string
        }
        Update: {
          announcement_id?: string
          id?: string
          membership_id?: string
          read_at?: string
          school_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "school_announcement_reads_announcement_id_school_id_fkey"
            columns: ["announcement_id", "school_id"]
            isOneToOne: false
            referencedRelation: "school_announcements"
            referencedColumns: ["id", "school_id"]
          },
          {
            foreignKeyName: "school_announcement_reads_membership_id_school_id_fkey"
            columns: ["membership_id", "school_id"]
            isOneToOne: false
            referencedRelation: "school_memberships"
            referencedColumns: ["id", "school_id"]
          },
          {
            foreignKeyName: "school_announcement_reads_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      school_announcements: {
        Row: {
          audience_type: string
          body: string
          created_at: string
          created_by_membership_id: string
          grade_label: string | null
          id: string
          published_at: string | null
          review_feedback: string | null
          reviewed_at: string | null
          reviewed_by_membership_id: string | null
          school_id: string
          section_id: string | null
          status: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          audience_type: string
          body: string
          created_at?: string
          created_by_membership_id: string
          grade_label?: string | null
          id?: string
          published_at?: string | null
          review_feedback?: string | null
          reviewed_at?: string | null
          reviewed_by_membership_id?: string | null
          school_id: string
          section_id?: string | null
          status?: string
          title: string
          updated_at?: string
        }
        Update: {
          audience_type?: string
          body?: string
          created_at?: string
          created_by_membership_id?: string
          grade_label?: string | null
          id?: string
          published_at?: string | null
          review_feedback?: string | null
          reviewed_at?: string | null
          reviewed_by_membership_id?: string | null
          school_id?: string
          section_id?: string | null
          status?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "school_announcements_created_by_membership_id_school_id_fkey"
            columns: ["created_by_membership_id", "school_id"]
            isOneToOne: false
            referencedRelation: "school_memberships"
            referencedColumns: ["id", "school_id"]
          },
          {
            foreignKeyName: "school_announcements_reviewed_by_membership_id_school_id_fkey"
            columns: ["reviewed_by_membership_id", "school_id"]
            isOneToOne: false
            referencedRelation: "school_memberships"
            referencedColumns: ["id", "school_id"]
          },
          {
            foreignKeyName: "school_announcements_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "school_announcements_section_id_school_id_fkey"
            columns: ["section_id", "school_id"]
            isOneToOne: false
            referencedRelation: "school_sections"
            referencedColumns: ["id", "school_id"]
          },
        ]
      }
      school_assessment_categories: {
        Row: {
          academic_year_id: string
          category_key: string
          category_name: string
          created_at: string
          grade_label: string
          id: string
          required: boolean
          school_id: string
          weight_percent: number
        }
        ComputedFields: never
        Insert: {
          academic_year_id: string
          category_key: string
          category_name: string
          created_at?: string
          grade_label: string
          id?: string
          required?: boolean
          school_id: string
          weight_percent: number
        }
        Update: {
          academic_year_id?: string
          category_key?: string
          category_name?: string
          created_at?: string
          grade_label?: string
          id?: string
          required?: boolean
          school_id?: string
          weight_percent?: number
        }
        Relationships: [
          {
            foreignKeyName: "school_assessment_categories_academic_year_id_school_id_fkey"
            columns: ["academic_year_id", "school_id"]
            isOneToOne: false
            referencedRelation: "school_academic_years"
            referencedColumns: ["id", "school_id"]
          },
          {
            foreignKeyName: "school_assessment_categories_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      school_assessments: {
        Row: {
          academic_year_id: string
          category_id: string
          created_at: string
          created_by_membership_id: string
          due_at: string | null
          id: string
          instructions: string | null
          max_score: number
          review_feedback: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          school_id: string
          section_id: string
          status: string
          subject_name: string
          term_id: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          academic_year_id: string
          category_id: string
          created_at?: string
          created_by_membership_id: string
          due_at?: string | null
          id?: string
          instructions?: string | null
          max_score: number
          review_feedback?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          school_id: string
          section_id: string
          status?: string
          subject_name: string
          term_id: string
          title: string
          updated_at?: string
        }
        Update: {
          academic_year_id?: string
          category_id?: string
          created_at?: string
          created_by_membership_id?: string
          due_at?: string | null
          id?: string
          instructions?: string | null
          max_score?: number
          review_feedback?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          school_id?: string
          section_id?: string
          status?: string
          subject_name?: string
          term_id?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "school_assessments_academic_year_id_school_id_fkey"
            columns: ["academic_year_id", "school_id"]
            isOneToOne: false
            referencedRelation: "school_academic_years"
            referencedColumns: ["id", "school_id"]
          },
          {
            foreignKeyName: "school_assessments_category_id_school_id_fkey"
            columns: ["category_id", "school_id"]
            isOneToOne: false
            referencedRelation: "school_assessment_categories"
            referencedColumns: ["id", "school_id"]
          },
          {
            foreignKeyName: "school_assessments_created_by_membership_id_school_id_fkey"
            columns: ["created_by_membership_id", "school_id"]
            isOneToOne: false
            referencedRelation: "school_memberships"
            referencedColumns: ["id", "school_id"]
          },
          {
            foreignKeyName: "school_assessments_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "school_assessments_section_id_school_id_fkey"
            columns: ["section_id", "school_id"]
            isOneToOne: false
            referencedRelation: "school_sections"
            referencedColumns: ["id", "school_id"]
          },
          {
            foreignKeyName: "school_assessments_term_id_school_id_fkey"
            columns: ["term_id", "school_id"]
            isOneToOne: false
            referencedRelation: "school_terms"
            referencedColumns: ["id", "school_id"]
          },
        ]
      }
      school_attendance_records: {
        Row: {
          attendance_status: string
          created_at: string
          id: string
          note: string | null
          recorded_by_membership_id: string
          school_id: string
          session_id: string
          student_membership_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          attendance_status: string
          created_at?: string
          id?: string
          note?: string | null
          recorded_by_membership_id: string
          school_id: string
          session_id: string
          student_membership_id: string
          updated_at?: string
        }
        Update: {
          attendance_status?: string
          created_at?: string
          id?: string
          note?: string | null
          recorded_by_membership_id?: string
          school_id?: string
          session_id?: string
          student_membership_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "school_attendance_records_recorded_by_membership_id_school_fkey"
            columns: ["recorded_by_membership_id", "school_id"]
            isOneToOne: false
            referencedRelation: "school_memberships"
            referencedColumns: ["id", "school_id"]
          },
          {
            foreignKeyName: "school_attendance_records_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "school_attendance_records_session_id_school_id_fkey"
            columns: ["session_id", "school_id"]
            isOneToOne: false
            referencedRelation: "school_attendance_sessions"
            referencedColumns: ["id", "school_id"]
          },
          {
            foreignKeyName: "school_attendance_records_student_membership_id_school_id_fkey"
            columns: ["student_membership_id", "school_id"]
            isOneToOne: false
            referencedRelation: "school_memberships"
            referencedColumns: ["id", "school_id"]
          },
        ]
      }
      school_attendance_sessions: {
        Row: {
          attendance_date: string
          created_at: string
          id: string
          recorded_by_membership_id: string
          school_id: string
          section_id: string
          status: string
          submitted_at: string | null
        }
        ComputedFields: never
        Insert: {
          attendance_date: string
          created_at?: string
          id?: string
          recorded_by_membership_id: string
          school_id: string
          section_id: string
          status?: string
          submitted_at?: string | null
        }
        Update: {
          attendance_date?: string
          created_at?: string
          id?: string
          recorded_by_membership_id?: string
          school_id?: string
          section_id?: string
          status?: string
          submitted_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "school_attendance_sessions_recorded_by_membership_id_schoo_fkey"
            columns: ["recorded_by_membership_id", "school_id"]
            isOneToOne: false
            referencedRelation: "school_memberships"
            referencedColumns: ["id", "school_id"]
          },
          {
            foreignKeyName: "school_attendance_sessions_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "school_attendance_sessions_section_id_school_id_fkey"
            columns: ["section_id", "school_id"]
            isOneToOne: false
            referencedRelation: "school_sections"
            referencedColumns: ["id", "school_id"]
          },
        ]
      }
      school_behavior_reports: {
        Row: {
          created_at: string
          description: string
          id: string
          report_type: string
          reported_by_membership_id: string
          review_note: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          school_id: string
          section_id: string
          severity: string
          status: string
          student_membership_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description: string
          id?: string
          report_type: string
          reported_by_membership_id: string
          review_note?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          school_id: string
          section_id: string
          severity?: string
          status?: string
          student_membership_id: string
        }
        Update: {
          created_at?: string
          description?: string
          id?: string
          report_type?: string
          reported_by_membership_id?: string
          review_note?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          school_id?: string
          section_id?: string
          severity?: string
          status?: string
          student_membership_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "school_behavior_reports_reported_by_membership_id_school_i_fkey"
            columns: ["reported_by_membership_id", "school_id"]
            isOneToOne: false
            referencedRelation: "school_memberships"
            referencedColumns: ["id", "school_id"]
          },
          {
            foreignKeyName: "school_behavior_reports_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "school_behavior_reports_section_id_school_id_fkey"
            columns: ["section_id", "school_id"]
            isOneToOne: false
            referencedRelation: "school_sections"
            referencedColumns: ["id", "school_id"]
          },
          {
            foreignKeyName: "school_behavior_reports_student_membership_id_school_id_fkey"
            columns: ["student_membership_id", "school_id"]
            isOneToOne: false
            referencedRelation: "school_memberships"
            referencedColumns: ["id", "school_id"]
          },
        ]
      }
      school_calendar_events: {
        Row: {
          all_day: boolean
          audience_type: string
          created_at: string
          created_by_membership_id: string
          description: string
          ends_at: string
          event_type: string
          grade_label: string | null
          id: string
          location: string
          school_id: string
          section_id: string | null
          starts_at: string
          status: string
          title: string
          updated_at: string
          updated_by_membership_id: string
        }
        ComputedFields: never
        Insert: {
          all_day?: boolean
          audience_type?: string
          created_at?: string
          created_by_membership_id: string
          description?: string
          ends_at: string
          event_type: string
          grade_label?: string | null
          id?: string
          location?: string
          school_id: string
          section_id?: string | null
          starts_at: string
          status?: string
          title: string
          updated_at?: string
          updated_by_membership_id: string
        }
        Update: {
          all_day?: boolean
          audience_type?: string
          created_at?: string
          created_by_membership_id?: string
          description?: string
          ends_at?: string
          event_type?: string
          grade_label?: string | null
          id?: string
          location?: string
          school_id?: string
          section_id?: string | null
          starts_at?: string
          status?: string
          title?: string
          updated_at?: string
          updated_by_membership_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "school_calendar_event_creator_school_fk"
            columns: ["created_by_membership_id", "school_id"]
            isOneToOne: false
            referencedRelation: "school_memberships"
            referencedColumns: ["id", "school_id"]
          },
          {
            foreignKeyName: "school_calendar_event_section_school_fk"
            columns: ["section_id", "school_id"]
            isOneToOne: false
            referencedRelation: "school_sections"
            referencedColumns: ["id", "school_id"]
          },
          {
            foreignKeyName: "school_calendar_event_updater_school_fk"
            columns: ["updated_by_membership_id", "school_id"]
            isOneToOne: false
            referencedRelation: "school_memberships"
            referencedColumns: ["id", "school_id"]
          },
          {
            foreignKeyName: "school_calendar_events_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      school_content_review_events: {
        Row: {
          content_id: string
          content_type: string
          created_at: string
          feedback: string | null
          id: string
          review_status: string
          reviewed_by_membership_id: string
          school_id: string
          submitted_by_membership_id: string
        }
        ComputedFields: never
        Insert: {
          content_id: string
          content_type: string
          created_at?: string
          feedback?: string | null
          id?: string
          review_status: string
          reviewed_by_membership_id: string
          school_id: string
          submitted_by_membership_id: string
        }
        Update: {
          content_id?: string
          content_type?: string
          created_at?: string
          feedback?: string | null
          id?: string
          review_status?: string
          reviewed_by_membership_id?: string
          school_id?: string
          submitted_by_membership_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "school_content_review_events_reviewed_by_membership_id_sch_fkey"
            columns: ["reviewed_by_membership_id", "school_id"]
            isOneToOne: false
            referencedRelation: "school_memberships"
            referencedColumns: ["id", "school_id"]
          },
          {
            foreignKeyName: "school_content_review_events_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "school_content_review_events_submitted_by_membership_id_sc_fkey"
            columns: ["submitted_by_membership_id", "school_id"]
            isOneToOne: false
            referencedRelation: "school_memberships"
            referencedColumns: ["id", "school_id"]
          },
        ]
      }
      school_conversation_participants: {
        Row: {
          added_by_membership_id: string
          conversation_id: string
          created_at: string
          id: string
          membership_id: string
          school_id: string
        }
        ComputedFields: never
        Insert: {
          added_by_membership_id: string
          conversation_id: string
          created_at?: string
          id?: string
          membership_id: string
          school_id: string
        }
        Update: {
          added_by_membership_id?: string
          conversation_id?: string
          created_at?: string
          id?: string
          membership_id?: string
          school_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "school_conversation_participa_added_by_membership_id_schoo_fkey"
            columns: ["added_by_membership_id", "school_id"]
            isOneToOne: false
            referencedRelation: "school_memberships"
            referencedColumns: ["id", "school_id"]
          },
          {
            foreignKeyName: "school_conversation_participants_conversation_id_school_id_fkey"
            columns: ["conversation_id", "school_id"]
            isOneToOne: false
            referencedRelation: "school_conversations"
            referencedColumns: ["id", "school_id"]
          },
          {
            foreignKeyName: "school_conversation_participants_membership_id_school_id_fkey"
            columns: ["membership_id", "school_id"]
            isOneToOne: false
            referencedRelation: "school_memberships"
            referencedColumns: ["id", "school_id"]
          },
          {
            foreignKeyName: "school_conversation_participants_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      school_conversations: {
        Row: {
          archived_at: string | null
          conversation_type: string
          created_at: string
          created_by_membership_id: string
          id: string
          last_message_at: string | null
          school_id: string
          section_id: string | null
          student_membership_id: string | null
          subject_name: string | null
        }
        ComputedFields: never
        Insert: {
          archived_at?: string | null
          conversation_type: string
          created_at?: string
          created_by_membership_id: string
          id?: string
          last_message_at?: string | null
          school_id: string
          section_id?: string | null
          student_membership_id?: string | null
          subject_name?: string | null
        }
        Update: {
          archived_at?: string | null
          conversation_type?: string
          created_at?: string
          created_by_membership_id?: string
          id?: string
          last_message_at?: string | null
          school_id?: string
          section_id?: string | null
          student_membership_id?: string | null
          subject_name?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "school_conversations_created_by_membership_id_school_id_fkey"
            columns: ["created_by_membership_id", "school_id"]
            isOneToOne: false
            referencedRelation: "school_memberships"
            referencedColumns: ["id", "school_id"]
          },
          {
            foreignKeyName: "school_conversations_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "school_conversations_section_id_school_id_fkey"
            columns: ["section_id", "school_id"]
            isOneToOne: false
            referencedRelation: "school_sections"
            referencedColumns: ["id", "school_id"]
          },
          {
            foreignKeyName: "school_conversations_student_membership_id_school_id_fkey"
            columns: ["student_membership_id", "school_id"]
            isOneToOne: false
            referencedRelation: "school_memberships"
            referencedColumns: ["id", "school_id"]
          },
        ]
      }
      school_curriculum_progress: {
        Row: {
          completed_at: string | null
          id: string
          school_id: string
          section_id: string
          started_at: string | null
          status: string
          teacher_membership_id: string
          teacher_note: string
          unit_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          completed_at?: string | null
          id?: string
          school_id: string
          section_id: string
          started_at?: string | null
          status?: string
          teacher_membership_id: string
          teacher_note?: string
          unit_id: string
          updated_at?: string
        }
        Update: {
          completed_at?: string | null
          id?: string
          school_id?: string
          section_id?: string
          started_at?: string | null
          status?: string
          teacher_membership_id?: string
          teacher_note?: string
          unit_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "school_curriculum_progress_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "school_curriculum_progress_school_section_fk"
            columns: ["section_id", "school_id"]
            isOneToOne: false
            referencedRelation: "school_sections"
            referencedColumns: ["id", "school_id"]
          },
          {
            foreignKeyName: "school_curriculum_progress_school_unit_fk"
            columns: ["unit_id", "school_id"]
            isOneToOne: false
            referencedRelation: "school_curriculum_units"
            referencedColumns: ["id", "school_id"]
          },
          {
            foreignKeyName: "school_curriculum_progress_section_id_fkey"
            columns: ["section_id"]
            isOneToOne: false
            referencedRelation: "school_sections"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "school_curriculum_progress_teacher_membership_id_fkey"
            columns: ["teacher_membership_id"]
            isOneToOne: false
            referencedRelation: "school_memberships"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "school_curriculum_progress_teacher_school_fk"
            columns: ["teacher_membership_id", "school_id"]
            isOneToOne: false
            referencedRelation: "school_memberships"
            referencedColumns: ["id", "school_id"]
          },
          {
            foreignKeyName: "school_curriculum_progress_unit_id_fkey"
            columns: ["unit_id"]
            isOneToOne: false
            referencedRelation: "school_curriculum_units"
            referencedColumns: ["id"]
          },
        ]
      }
      school_curriculum_progress_events: {
        Row: {
          actor_membership_id: string | null
          created_at: string
          id: string
          new_status: string
          note: string
          previous_status: string | null
          progress_id: string
          school_id: string
          section_id: string
          unit_id: string
        }
        ComputedFields: never
        Insert: {
          actor_membership_id?: string | null
          created_at?: string
          id?: string
          new_status: string
          note?: string
          previous_status?: string | null
          progress_id: string
          school_id: string
          section_id: string
          unit_id: string
        }
        Update: {
          actor_membership_id?: string | null
          created_at?: string
          id?: string
          new_status?: string
          note?: string
          previous_status?: string | null
          progress_id?: string
          school_id?: string
          section_id?: string
          unit_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "school_curriculum_progress_events_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      school_curriculum_unit_events: {
        Row: {
          actor_user_id: string | null
          created_at: string
          event_type: string
          id: string
          school_id: string
          unit_id: string
          unit_snapshot: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          actor_user_id?: string | null
          created_at?: string
          event_type: string
          id?: string
          school_id: string
          unit_id: string
          unit_snapshot: NonNullable<Json>
        }
        Update: {
          actor_user_id?: string | null
          created_at?: string
          event_type?: string
          id?: string
          school_id?: string
          unit_id?: string
          unit_snapshot?: NonNullable<Json>
        }
        Relationships: [
          {
            foreignKeyName: "school_curriculum_unit_events_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      school_curriculum_units: {
        Row: {
          academic_year_id: string
          created_at: string
          created_by: string
          description: string
          expected_end: string | null
          expected_start: string | null
          grade_label: string
          id: string
          is_active: boolean
          school_id: string
          sequence_number: number
          source_catalog_id: string | null
          source_library_book_id: string | null
          source_title: string
          source_type: string
          source_url: string | null
          source_verification: string
          subject_name: string
          title: string
          unit_code: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          academic_year_id: string
          created_at?: string
          created_by?: string
          description?: string
          expected_end?: string | null
          expected_start?: string | null
          grade_label: string
          id?: string
          is_active?: boolean
          school_id: string
          sequence_number: number
          source_catalog_id?: string | null
          source_library_book_id?: string | null
          source_title?: string
          source_type?: string
          source_url?: string | null
          source_verification?: string
          subject_name: string
          title: string
          unit_code: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          academic_year_id?: string
          created_at?: string
          created_by?: string
          description?: string
          expected_end?: string | null
          expected_start?: string | null
          grade_label?: string
          id?: string
          is_active?: boolean
          school_id?: string
          sequence_number?: number
          source_catalog_id?: string | null
          source_library_book_id?: string | null
          source_title?: string
          source_type?: string
          source_url?: string | null
          source_verification?: string
          subject_name?: string
          title?: string
          unit_code?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "school_curriculum_unit_year_school_fk"
            columns: ["academic_year_id", "school_id"]
            isOneToOne: false
            referencedRelation: "school_academic_years"
            referencedColumns: ["id", "school_id"]
          },
          {
            foreignKeyName: "school_curriculum_units_academic_year_id_fkey"
            columns: ["academic_year_id"]
            isOneToOne: false
            referencedRelation: "school_academic_years"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "school_curriculum_units_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "school_curriculum_units_source_catalog_id_fkey"
            columns: ["source_catalog_id"]
            isOneToOne: false
            referencedRelation: "curriculum_textbook_catalog"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "school_curriculum_units_source_library_book_id_fkey"
            columns: ["source_library_book_id"]
            isOneToOne: false
            referencedRelation: "library_books"
            referencedColumns: ["id"]
          },
        ]
      }
      school_disciplinary_recommendations: {
        Row: {
          created_at: string
          decision_note: string | null
          id: string
          reason: string
          recommendation: string
          reviewed_at: string | null
          reviewed_by_membership_id: string | null
          reviewed_by_user_id: string | null
          school_id: string
          status: string
          submitted_by_membership_id: string
          target_kind: string
          target_membership_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          decision_note?: string | null
          id?: string
          reason: string
          recommendation: string
          reviewed_at?: string | null
          reviewed_by_membership_id?: string | null
          reviewed_by_user_id?: string | null
          school_id: string
          status?: string
          submitted_by_membership_id: string
          target_kind: string
          target_membership_id: string
        }
        Update: {
          created_at?: string
          decision_note?: string | null
          id?: string
          reason?: string
          recommendation?: string
          reviewed_at?: string | null
          reviewed_by_membership_id?: string | null
          reviewed_by_user_id?: string | null
          school_id?: string
          status?: string
          submitted_by_membership_id?: string
          target_kind?: string
          target_membership_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "school_disciplinary_recommend_reviewed_by_membership_id_sc_fkey"
            columns: ["reviewed_by_membership_id", "school_id"]
            isOneToOne: false
            referencedRelation: "school_memberships"
            referencedColumns: ["id", "school_id"]
          },
          {
            foreignKeyName: "school_disciplinary_recommend_submitted_by_membership_id_s_fkey"
            columns: ["submitted_by_membership_id", "school_id"]
            isOneToOne: false
            referencedRelation: "school_memberships"
            referencedColumns: ["id", "school_id"]
          },
          {
            foreignKeyName: "school_disciplinary_recommend_target_membership_id_school__fkey"
            columns: ["target_membership_id", "school_id"]
            isOneToOne: false
            referencedRelation: "school_memberships"
            referencedColumns: ["id", "school_id"]
          },
          {
            foreignKeyName: "school_disciplinary_recommendations_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      school_division_director_notifications: {
        Row: {
          audience: string
          body: string
          created_at: string
          created_by: string
          division_scope: string
          filters: NonNullable<Json>
          id: string
          school_id: string
          selected_student_membership_ids: string[]
          title: string
        }
        ComputedFields: never
        Insert: {
          audience: string
          body: string
          created_at?: string
          created_by: string
          division_scope: string
          filters?: NonNullable<Json>
          id?: string
          school_id: string
          selected_student_membership_ids?: string[]
          title: string
        }
        Update: {
          audience?: string
          body?: string
          created_at?: string
          created_by?: string
          division_scope?: string
          filters?: NonNullable<Json>
          id?: string
          school_id?: string
          selected_student_membership_ids?: string[]
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "school_division_director_notifications_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      school_division_escalations: {
        Row: {
          category: string
          created_at: string
          created_by_membership_id: string
          director_response: string | null
          division_scope: string
          id: string
          requested_action: string
          resolved_at: string | null
          reviewed_at: string | null
          reviewed_by_membership_id: string | null
          school_id: string
          status: string
          subject: string
          summary: string
          target_membership_id: string | null
          updated_at: string
          urgency: string
        }
        ComputedFields: never
        Insert: {
          category: string
          created_at?: string
          created_by_membership_id: string
          director_response?: string | null
          division_scope: string
          id?: string
          requested_action: string
          resolved_at?: string | null
          reviewed_at?: string | null
          reviewed_by_membership_id?: string | null
          school_id: string
          status?: string
          subject: string
          summary: string
          target_membership_id?: string | null
          updated_at?: string
          urgency?: string
        }
        Update: {
          category?: string
          created_at?: string
          created_by_membership_id?: string
          director_response?: string | null
          division_scope?: string
          id?: string
          requested_action?: string
          resolved_at?: string | null
          reviewed_at?: string | null
          reviewed_by_membership_id?: string | null
          school_id?: string
          status?: string
          subject?: string
          summary?: string
          target_membership_id?: string | null
          updated_at?: string
          urgency?: string
        }
        Relationships: [
          {
            foreignKeyName: "school_division_escalations_created_by_membership_id_schoo_fkey"
            columns: ["created_by_membership_id", "school_id"]
            isOneToOne: false
            referencedRelation: "school_memberships"
            referencedColumns: ["id", "school_id"]
          },
          {
            foreignKeyName: "school_division_escalations_reviewed_by_membership_id_scho_fkey"
            columns: ["reviewed_by_membership_id", "school_id"]
            isOneToOne: false
            referencedRelation: "school_memberships"
            referencedColumns: ["id", "school_id"]
          },
          {
            foreignKeyName: "school_division_escalations_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "school_division_escalations_target_membership_id_school_id_fkey"
            columns: ["target_membership_id", "school_id"]
            isOneToOne: false
            referencedRelation: "school_memberships"
            referencedColumns: ["id", "school_id"]
          },
        ]
      }
      school_division_grade_mappings: {
        Row: {
          created_at: string
          created_by_membership_id: string
          division_scope: string
          grade_label: string
          id: string
          school_id: string
          updated_at: string
          updated_by_membership_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by_membership_id: string
          division_scope: string
          grade_label: string
          id?: string
          school_id: string
          updated_at?: string
          updated_by_membership_id: string
        }
        Update: {
          created_at?: string
          created_by_membership_id?: string
          division_scope?: string
          grade_label?: string
          id?: string
          school_id?: string
          updated_at?: string
          updated_by_membership_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "school_division_grade_mapping_created_by_membership_id_sch_fkey"
            columns: ["created_by_membership_id", "school_id"]
            isOneToOne: false
            referencedRelation: "school_memberships"
            referencedColumns: ["id", "school_id"]
          },
          {
            foreignKeyName: "school_division_grade_mapping_updated_by_membership_id_sch_fkey"
            columns: ["updated_by_membership_id", "school_id"]
            isOneToOne: false
            referencedRelation: "school_memberships"
            referencedColumns: ["id", "school_id"]
          },
          {
            foreignKeyName: "school_division_grade_mappings_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      school_fee_payments: {
        Row: {
          amount: number
          created_at: string
          id: string
          invoice_id: string
          payment_method: string
          receipt_number: string
          received_at: string
          recorded_by: string | null
          reference: string | null
          reversal_reason: string | null
          school_id: string
          status: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string
          id?: string
          invoice_id: string
          payment_method: string
          receipt_number: string
          received_at?: string
          recorded_by?: string | null
          reference?: string | null
          reversal_reason?: string | null
          school_id: string
          status?: string
        }
        Update: {
          amount?: number
          created_at?: string
          id?: string
          invoice_id?: string
          payment_method?: string
          receipt_number?: string
          received_at?: string
          recorded_by?: string | null
          reference?: string | null
          reversal_reason?: string | null
          school_id?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "school_fee_payments_invoice_id_school_id_fkey"
            columns: ["invoice_id", "school_id"]
            isOneToOne: false
            referencedRelation: "school_student_invoices"
            referencedColumns: ["id", "school_id"]
          },
          {
            foreignKeyName: "school_fee_payments_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      school_fee_structures: {
        Row: {
          academic_year_id: string
          active: boolean
          amount: number
          created_at: string
          created_by: string | null
          currency: string
          description: string | null
          due_date: string | null
          fee_name: string
          grade_label: string
          id: string
          is_mandatory: boolean
          school_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          academic_year_id: string
          active?: boolean
          amount: number
          created_at?: string
          created_by?: string | null
          currency?: string
          description?: string | null
          due_date?: string | null
          fee_name: string
          grade_label: string
          id?: string
          is_mandatory?: boolean
          school_id: string
          updated_at?: string
        }
        Update: {
          academic_year_id?: string
          active?: boolean
          amount?: number
          created_at?: string
          created_by?: string | null
          currency?: string
          description?: string | null
          due_date?: string | null
          fee_name?: string
          grade_label?: string
          id?: string
          is_mandatory?: boolean
          school_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "school_fee_structures_academic_year_id_school_id_fkey"
            columns: ["academic_year_id", "school_id"]
            isOneToOne: false
            referencedRelation: "school_academic_years"
            referencedColumns: ["id", "school_id"]
          },
          {
            foreignKeyName: "school_fee_structures_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      school_finance_audit_events: {
        Row: {
          actor_id: string | null
          created_at: string
          details: NonNullable<Json>
          entity_id: string
          entity_type: string
          event_type: string
          id: string
          school_id: string
        }
        ComputedFields: never
        Insert: {
          actor_id?: string | null
          created_at?: string
          details?: NonNullable<Json>
          entity_id: string
          entity_type: string
          event_type: string
          id?: string
          school_id: string
        }
        Update: {
          actor_id?: string | null
          created_at?: string
          details?: NonNullable<Json>
          entity_id?: string
          entity_type?: string
          event_type?: string
          id?: string
          school_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "school_finance_audit_events_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      school_finance_followups: {
        Row: {
          created_at: string
          id: string
          invoice_id: string
          note: string
          resolution_note: string | null
          reviewed_at: string | null
          reviewed_by_membership_id: string | null
          school_id: string
          status: string
          student_membership_id: string
          submitted_by_membership_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          invoice_id: string
          note: string
          resolution_note?: string | null
          reviewed_at?: string | null
          reviewed_by_membership_id?: string | null
          school_id: string
          status?: string
          student_membership_id: string
          submitted_by_membership_id: string
        }
        Update: {
          created_at?: string
          id?: string
          invoice_id?: string
          note?: string
          resolution_note?: string | null
          reviewed_at?: string | null
          reviewed_by_membership_id?: string | null
          school_id?: string
          status?: string
          student_membership_id?: string
          submitted_by_membership_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "school_finance_followups_invoice_id_school_id_fkey"
            columns: ["invoice_id", "school_id"]
            isOneToOne: false
            referencedRelation: "school_student_invoices"
            referencedColumns: ["id", "school_id"]
          },
          {
            foreignKeyName: "school_finance_followups_reviewed_by_membership_id_school__fkey"
            columns: ["reviewed_by_membership_id", "school_id"]
            isOneToOne: false
            referencedRelation: "school_memberships"
            referencedColumns: ["id", "school_id"]
          },
          {
            foreignKeyName: "school_finance_followups_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "school_finance_followups_student_membership_id_school_id_fkey"
            columns: ["student_membership_id", "school_id"]
            isOneToOne: false
            referencedRelation: "school_memberships"
            referencedColumns: ["id", "school_id"]
          },
          {
            foreignKeyName: "school_finance_followups_submitted_by_membership_id_school_fkey"
            columns: ["submitted_by_membership_id", "school_id"]
            isOneToOne: false
            referencedRelation: "school_memberships"
            referencedColumns: ["id", "school_id"]
          },
        ]
      }
      school_grade_scales: {
        Row: {
          created_at: string
          description: string | null
          grade_label: string
          id: string
          letter_grade: string
          maximum_score: number
          minimum_score: number
          school_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          grade_label: string
          id?: string
          letter_grade: string
          maximum_score: number
          minimum_score: number
          school_id: string
        }
        Update: {
          created_at?: string
          description?: string | null
          grade_label?: string
          id?: string
          letter_grade?: string
          maximum_score?: number
          minimum_score?: number
          school_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "school_grade_scales_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      school_grading_policies: {
        Row: {
          academic_year_id: string
          grade_label: string
          id: string
          missing_mark_rule: string
          pass_mark: number
          rank_scope: string
          school_id: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          academic_year_id: string
          grade_label: string
          id?: string
          missing_mark_rule?: string
          pass_mark?: number
          rank_scope?: string
          school_id: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          academic_year_id?: string
          grade_label?: string
          id?: string
          missing_mark_rule?: string
          pass_mark?: number
          rank_scope?: string
          school_id?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "school_grading_policies_academic_year_id_school_id_fkey"
            columns: ["academic_year_id", "school_id"]
            isOneToOne: false
            referencedRelation: "school_academic_years"
            referencedColumns: ["id", "school_id"]
          },
          {
            foreignKeyName: "school_grading_policies_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      school_homework_assignments: {
        Row: {
          created_at: string
          due_at: string | null
          id: string
          instructions: string
          review_feedback: string | null
          reviewed_at: string | null
          reviewed_by_membership_id: string | null
          school_id: string
          section_id: string
          status: string
          subject_name: string
          teacher_membership_id: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          due_at?: string | null
          id?: string
          instructions: string
          review_feedback?: string | null
          reviewed_at?: string | null
          reviewed_by_membership_id?: string | null
          school_id: string
          section_id: string
          status?: string
          subject_name: string
          teacher_membership_id: string
          title: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          due_at?: string | null
          id?: string
          instructions?: string
          review_feedback?: string | null
          reviewed_at?: string | null
          reviewed_by_membership_id?: string | null
          school_id?: string
          section_id?: string
          status?: string
          subject_name?: string
          teacher_membership_id?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "school_homework_assignments_reviewed_by_membership_id_scho_fkey"
            columns: ["reviewed_by_membership_id", "school_id"]
            isOneToOne: false
            referencedRelation: "school_memberships"
            referencedColumns: ["id", "school_id"]
          },
          {
            foreignKeyName: "school_homework_assignments_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "school_homework_assignments_section_id_school_id_fkey"
            columns: ["section_id", "school_id"]
            isOneToOne: false
            referencedRelation: "school_sections"
            referencedColumns: ["id", "school_id"]
          },
          {
            foreignKeyName: "school_homework_assignments_teacher_membership_id_school_i_fkey"
            columns: ["teacher_membership_id", "school_id"]
            isOneToOne: false
            referencedRelation: "school_memberships"
            referencedColumns: ["id", "school_id"]
          },
        ]
      }
      school_homework_submissions: {
        Row: {
          attachment_path: string | null
          feedback: string | null
          grade: number | null
          graded_at: string | null
          graded_by_membership_id: string | null
          homework_id: string
          id: string
          response_text: string | null
          school_id: string
          status: string
          student_membership_id: string
          submitted_at: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          attachment_path?: string | null
          feedback?: string | null
          grade?: number | null
          graded_at?: string | null
          graded_by_membership_id?: string | null
          homework_id: string
          id?: string
          response_text?: string | null
          school_id: string
          status?: string
          student_membership_id: string
          submitted_at?: string
          updated_at?: string
        }
        Update: {
          attachment_path?: string | null
          feedback?: string | null
          grade?: number | null
          graded_at?: string | null
          graded_by_membership_id?: string | null
          homework_id?: string
          id?: string
          response_text?: string | null
          school_id?: string
          status?: string
          student_membership_id?: string
          submitted_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "school_homework_submissions_graded_by_membership_id_school_fkey"
            columns: ["graded_by_membership_id", "school_id"]
            isOneToOne: false
            referencedRelation: "school_memberships"
            referencedColumns: ["id", "school_id"]
          },
          {
            foreignKeyName: "school_homework_submissions_homework_id_school_id_fkey"
            columns: ["homework_id", "school_id"]
            isOneToOne: false
            referencedRelation: "school_homework_assignments"
            referencedColumns: ["id", "school_id"]
          },
          {
            foreignKeyName: "school_homework_submissions_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "school_homework_submissions_student_membership_id_school_i_fkey"
            columns: ["student_membership_id", "school_id"]
            isOneToOne: false
            referencedRelation: "school_memberships"
            referencedColumns: ["id", "school_id"]
          },
        ]
      }
      school_hr_staff_documents: {
        Row: {
          archived_at: string | null
          archived_by_membership_id: string | null
          created_at: string
          document_type: string
          effective_date: string | null
          expiry_date: string | null
          file_size_bytes: number
          id: string
          mime_type: string
          original_filename: string
          school_id: string
          staff_membership_id: string
          status: string
          storage_path: string
          title: string
          uploaded_by_membership_id: string
        }
        ComputedFields: never
        Insert: {
          archived_at?: string | null
          archived_by_membership_id?: string | null
          created_at?: string
          document_type: string
          effective_date?: string | null
          expiry_date?: string | null
          file_size_bytes: number
          id: string
          mime_type: string
          original_filename: string
          school_id: string
          staff_membership_id: string
          status?: string
          storage_path: string
          title: string
          uploaded_by_membership_id: string
        }
        Update: {
          archived_at?: string | null
          archived_by_membership_id?: string | null
          created_at?: string
          document_type?: string
          effective_date?: string | null
          expiry_date?: string | null
          file_size_bytes?: number
          id?: string
          mime_type?: string
          original_filename?: string
          school_id?: string
          staff_membership_id?: string
          status?: string
          storage_path?: string
          title?: string
          uploaded_by_membership_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "school_hr_staff_documents_archived_by_membership_id_fkey"
            columns: ["archived_by_membership_id"]
            isOneToOne: false
            referencedRelation: "school_memberships"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "school_hr_staff_documents_staff_membership_id_fkey"
            columns: ["staff_membership_id"]
            isOneToOne: false
            referencedRelation: "school_memberships"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "school_hr_staff_documents_uploaded_by_membership_id_fkey"
            columns: ["uploaded_by_membership_id"]
            isOneToOne: false
            referencedRelation: "school_memberships"
            referencedColumns: ["id"]
          },
        ]
      }
      school_invoice_sequences: {
        Row: {
          next_number: number
          school_id: string
        }
        ComputedFields: never
        Insert: {
          next_number?: number
          school_id: string
        }
        Update: {
          next_number?: number
          school_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "school_invoice_sequences_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: true
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      school_leadership_action_events: {
        Row: {
          action_type: string
          actor_membership_id: string
          actor_user_id: string | null
          after_state: NonNullable<Json>
          appointment_id: string
          before_state: Json | null
          created_at: string
          id: string
          reason: string | null
          school_id: string
          target_id: string
          target_table: string
        }
        ComputedFields: never
        Insert: {
          action_type: string
          actor_membership_id: string
          actor_user_id?: string | null
          after_state: NonNullable<Json>
          appointment_id: string
          before_state?: Json | null
          created_at?: string
          id?: string
          reason?: string | null
          school_id: string
          target_id: string
          target_table: string
        }
        Update: {
          action_type?: string
          actor_membership_id?: string
          actor_user_id?: string | null
          after_state?: NonNullable<Json>
          appointment_id?: string
          before_state?: Json | null
          created_at?: string
          id?: string
          reason?: string | null
          school_id?: string
          target_id?: string
          target_table?: string
        }
        Relationships: [
          {
            foreignKeyName: "school_leadership_action_events_actor_membership_id_fkey"
            columns: ["actor_membership_id"]
            isOneToOne: false
            referencedRelation: "school_memberships"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "school_leadership_action_events_appointment_id_fkey"
            columns: ["appointment_id"]
            isOneToOne: false
            referencedRelation: "school_leadership_appointments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "school_leadership_action_events_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      school_leadership_appointments: {
        Row: {
          appointed_by_membership_id: string
          change_reason: string | null
          created_at: string
          division_scope: string | null
          end_date: string | null
          id: string
          membership_id: string
          permissions: string[]
          position: string
          school_id: string
          start_date: string
          status: string
          team_name: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          appointed_by_membership_id: string
          change_reason?: string | null
          created_at?: string
          division_scope?: string | null
          end_date?: string | null
          id?: string
          membership_id: string
          permissions?: string[]
          position: string
          school_id: string
          start_date?: string
          status?: string
          team_name?: string | null
          updated_at?: string
        }
        Update: {
          appointed_by_membership_id?: string
          change_reason?: string | null
          created_at?: string
          division_scope?: string | null
          end_date?: string | null
          id?: string
          membership_id?: string
          permissions?: string[]
          position?: string
          school_id?: string
          start_date?: string
          status?: string
          team_name?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "school_leadership_appointment_appointed_by_membership_id_s_fkey"
            columns: ["appointed_by_membership_id", "school_id"]
            isOneToOne: false
            referencedRelation: "school_memberships"
            referencedColumns: ["id", "school_id"]
          },
          {
            foreignKeyName: "school_leadership_appointments_membership_id_school_id_fkey"
            columns: ["membership_id", "school_id"]
            isOneToOne: false
            referencedRelation: "school_memberships"
            referencedColumns: ["id", "school_id"]
          },
          {
            foreignKeyName: "school_leadership_appointments_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      school_leadership_audit_events: {
        Row: {
          actor_membership_id: string | null
          actor_user_id: string | null
          after_state: NonNullable<Json>
          appointment_id: string
          before_state: Json | null
          created_at: string
          event_type: string
          id: string
          reason: string | null
          school_id: string
        }
        ComputedFields: never
        Insert: {
          actor_membership_id?: string | null
          actor_user_id?: string | null
          after_state: NonNullable<Json>
          appointment_id: string
          before_state?: Json | null
          created_at?: string
          event_type: string
          id?: string
          reason?: string | null
          school_id: string
        }
        Update: {
          actor_membership_id?: string | null
          actor_user_id?: string | null
          after_state?: NonNullable<Json>
          appointment_id?: string
          before_state?: Json | null
          created_at?: string
          event_type?: string
          id?: string
          reason?: string | null
          school_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "school_leadership_audit_events_actor_membership_id_fkey"
            columns: ["actor_membership_id"]
            isOneToOne: false
            referencedRelation: "school_memberships"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "school_leadership_audit_events_appointment_id_fkey"
            columns: ["appointment_id"]
            isOneToOne: false
            referencedRelation: "school_leadership_appointments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "school_leadership_audit_events_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      school_leadership_structure_events: {
        Row: {
          actor_membership_id: string | null
          actor_user_id: string | null
          created_at: string
          details: NonNullable<Json>
          event_type: string
          id: string
          school_id: string
        }
        ComputedFields: never
        Insert: {
          actor_membership_id?: string | null
          actor_user_id?: string | null
          created_at?: string
          details?: NonNullable<Json>
          event_type: string
          id?: string
          school_id: string
        }
        Update: {
          actor_membership_id?: string | null
          actor_user_id?: string | null
          created_at?: string
          details?: NonNullable<Json>
          event_type?: string
          id?: string
          school_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "school_leadership_structure_events_actor_membership_id_fkey"
            columns: ["actor_membership_id"]
            isOneToOne: false
            referencedRelation: "school_memberships"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "school_leadership_structure_events_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      school_leadership_team_members: {
        Row: {
          appointment_id: string
          assigned_by_membership_id: string
          created_at: string
          id: string
          membership_id: string
          school_id: string
        }
        ComputedFields: never
        Insert: {
          appointment_id: string
          assigned_by_membership_id: string
          created_at?: string
          id?: string
          membership_id: string
          school_id: string
        }
        Update: {
          appointment_id?: string
          assigned_by_membership_id?: string
          created_at?: string
          id?: string
          membership_id?: string
          school_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "school_leadership_team_member_assigned_by_membership_id_sc_fkey"
            columns: ["assigned_by_membership_id", "school_id"]
            isOneToOne: false
            referencedRelation: "school_memberships"
            referencedColumns: ["id", "school_id"]
          },
          {
            foreignKeyName: "school_leadership_team_members_appointment_id_school_id_fkey"
            columns: ["appointment_id", "school_id"]
            isOneToOne: false
            referencedRelation: "school_leadership_appointments"
            referencedColumns: ["id", "school_id"]
          },
          {
            foreignKeyName: "school_leadership_team_members_membership_id_school_id_fkey"
            columns: ["membership_id", "school_id"]
            isOneToOne: false
            referencedRelation: "school_memberships"
            referencedColumns: ["id", "school_id"]
          },
          {
            foreignKeyName: "school_leadership_team_members_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      school_memberships: {
        Row: {
          age_at_enrollment: number | null
          created_at: string
          created_by: string | null
          end_reason: string | null
          ended_at: string | null
          grade_label: string | null
          id: string
          joined_at: string
          question_submission_suspended: boolean
          question_submission_suspended_at: string | null
          question_submission_suspended_by: string | null
          question_submission_suspension_reason: string | null
          school_id: string
          school_role: string
          school_username: string | null
          section_id: string | null
          status: string
          student_number: number | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          age_at_enrollment?: number | null
          created_at?: string
          created_by?: string | null
          end_reason?: string | null
          ended_at?: string | null
          grade_label?: string | null
          id?: string
          joined_at?: string
          question_submission_suspended?: boolean
          question_submission_suspended_at?: string | null
          question_submission_suspended_by?: string | null
          question_submission_suspension_reason?: string | null
          school_id: string
          school_role: string
          school_username?: string | null
          section_id?: string | null
          status?: string
          student_number?: number | null
          updated_at?: string
          user_id: string
        }
        Update: {
          age_at_enrollment?: number | null
          created_at?: string
          created_by?: string | null
          end_reason?: string | null
          ended_at?: string | null
          grade_label?: string | null
          id?: string
          joined_at?: string
          question_submission_suspended?: boolean
          question_submission_suspended_at?: string | null
          question_submission_suspended_by?: string | null
          question_submission_suspension_reason?: string | null
          school_id?: string
          school_role?: string
          school_username?: string | null
          section_id?: string | null
          status?: string
          student_number?: number | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "school_membership_section_same_school_fk"
            columns: ["section_id", "school_id"]
            isOneToOne: false
            referencedRelation: "school_sections"
            referencedColumns: ["id", "school_id"]
          },
          {
            foreignKeyName: "school_memberships_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      school_message_reads: {
        Row: {
          id: string
          membership_id: string
          message_id: string
          read_at: string
          school_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          membership_id: string
          message_id: string
          read_at?: string
          school_id: string
        }
        Update: {
          id?: string
          membership_id?: string
          message_id?: string
          read_at?: string
          school_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "school_message_reads_membership_id_school_id_fkey"
            columns: ["membership_id", "school_id"]
            isOneToOne: false
            referencedRelation: "school_memberships"
            referencedColumns: ["id", "school_id"]
          },
          {
            foreignKeyName: "school_message_reads_message_id_school_id_fkey"
            columns: ["message_id", "school_id"]
            isOneToOne: false
            referencedRelation: "school_messages"
            referencedColumns: ["id", "school_id"]
          },
          {
            foreignKeyName: "school_message_reads_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      school_messages: {
        Row: {
          body: string
          conversation_id: string
          created_at: string
          id: string
          school_id: string
          sender_membership_id: string
        }
        ComputedFields: never
        Insert: {
          body: string
          conversation_id: string
          created_at?: string
          id?: string
          school_id: string
          sender_membership_id: string
        }
        Update: {
          body?: string
          conversation_id?: string
          created_at?: string
          id?: string
          school_id?: string
          sender_membership_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "school_messages_conversation_id_school_id_fkey"
            columns: ["conversation_id", "school_id"]
            isOneToOne: false
            referencedRelation: "school_conversations"
            referencedColumns: ["id", "school_id"]
          },
          {
            foreignKeyName: "school_messages_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "school_messages_sender_membership_id_school_id_fkey"
            columns: ["sender_membership_id", "school_id"]
            isOneToOne: false
            referencedRelation: "school_memberships"
            referencedColumns: ["id", "school_id"]
          },
        ]
      }
      school_networks: {
        Row: {
          created_at: string
          created_by: string | null
          id: string
          name: string
          network_key: boolean
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          id?: string
          name: string
          network_key?: boolean
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          id?: string
          name?: string
          network_key?: boolean
          updated_at?: string
        }
        Relationships: []
      }
      school_operations_audit_events: {
        Row: {
          action_type: string
          actor_membership_id: string | null
          actor_user_id: string | null
          after_state: NonNullable<Json>
          before_state: Json | null
          created_at: string
          entity_id: string
          entity_type: string
          id: string
          reason: string
          school_id: string
        }
        ComputedFields: never
        Insert: {
          action_type: string
          actor_membership_id?: string | null
          actor_user_id?: string | null
          after_state: NonNullable<Json>
          before_state?: Json | null
          created_at?: string
          entity_id: string
          entity_type: string
          id?: string
          reason: string
          school_id: string
        }
        Update: {
          action_type?: string
          actor_membership_id?: string | null
          actor_user_id?: string | null
          after_state?: NonNullable<Json>
          before_state?: Json | null
          created_at?: string
          entity_id?: string
          entity_type?: string
          id?: string
          reason?: string
          school_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "school_operations_audit_events_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      school_parent_notifications: {
        Row: {
          created_at: string
          id: string
          message: string
          notification_type: string
          parent_membership_id: string
          read_at: string | null
          school_id: string
          student_membership_id: string
          title: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          message: string
          notification_type: string
          parent_membership_id: string
          read_at?: string | null
          school_id: string
          student_membership_id: string
          title: string
        }
        Update: {
          created_at?: string
          id?: string
          message?: string
          notification_type?: string
          parent_membership_id?: string
          read_at?: string | null
          school_id?: string
          student_membership_id?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "school_parent_notifications_parent_membership_id_school_id_fkey"
            columns: ["parent_membership_id", "school_id"]
            isOneToOne: false
            referencedRelation: "school_memberships"
            referencedColumns: ["id", "school_id"]
          },
          {
            foreignKeyName: "school_parent_notifications_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "school_parent_notifications_student_membership_id_school_i_fkey"
            columns: ["student_membership_id", "school_id"]
            isOneToOne: false
            referencedRelation: "school_memberships"
            referencedColumns: ["id", "school_id"]
          },
        ]
      }
      school_parent_student_links: {
        Row: {
          ended_at: string | null
          id: string
          linked_at: string
          linked_by: string | null
          parent_membership_id: string
          school_id: string
          status: string
          student_membership_id: string
        }
        ComputedFields: never
        Insert: {
          ended_at?: string | null
          id?: string
          linked_at?: string
          linked_by?: string | null
          parent_membership_id: string
          school_id: string
          status?: string
          student_membership_id: string
        }
        Update: {
          ended_at?: string | null
          id?: string
          linked_at?: string
          linked_by?: string | null
          parent_membership_id?: string
          school_id?: string
          status?: string
          student_membership_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "school_parent_student_links_parent_membership_id_school_id_fkey"
            columns: ["parent_membership_id", "school_id"]
            isOneToOne: false
            referencedRelation: "school_memberships"
            referencedColumns: ["id", "school_id"]
          },
          {
            foreignKeyName: "school_parent_student_links_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "school_parent_student_links_student_membership_id_school_i_fkey"
            columns: ["student_membership_id", "school_id"]
            isOneToOne: false
            referencedRelation: "school_memberships"
            referencedColumns: ["id", "school_id"]
          },
        ]
      }
      school_policy_settings: {
        Row: {
          absence_review_threshold: number
          attendance_notifications_enabled: boolean
          behavior_notifications_enabled: boolean
          report_card_notifications_enabled: boolean
          school_id: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          absence_review_threshold?: number
          attendance_notifications_enabled?: boolean
          behavior_notifications_enabled?: boolean
          report_card_notifications_enabled?: boolean
          school_id: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          absence_review_threshold?: number
          attendance_notifications_enabled?: boolean
          behavior_notifications_enabled?: boolean
          report_card_notifications_enabled?: boolean
          school_id?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "school_policy_settings_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: true
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      school_receipt_sequences: {
        Row: {
          next_number: number
          school_id: string
        }
        ComputedFields: never
        Insert: {
          next_number?: number
          school_id: string
        }
        Update: {
          next_number?: number
          school_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "school_receipt_sequences_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: true
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      school_record_events: {
        Row: {
          actor_id: string | null
          created_at: string
          details: NonNullable<Json>
          event_type: string
          id: string
          membership_id: string
          school_id: string
        }
        ComputedFields: never
        Insert: {
          actor_id?: string | null
          created_at?: string
          details?: NonNullable<Json>
          event_type: string
          id?: string
          membership_id: string
          school_id: string
        }
        Update: {
          actor_id?: string | null
          created_at?: string
          details?: NonNullable<Json>
          event_type?: string
          id?: string
          membership_id?: string
          school_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "school_record_events_membership_id_school_id_fkey"
            columns: ["membership_id", "school_id"]
            isOneToOne: false
            referencedRelation: "school_memberships"
            referencedColumns: ["id", "school_id"]
          },
          {
            foreignKeyName: "school_record_events_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      school_schedule_entries: {
        Row: {
          academic_year_id: string
          created_at: string
          created_by_membership_id: string
          effective_from: string
          effective_until: string | null
          ends_at: string
          id: string
          room_label: string
          school_id: string
          section_id: string
          starts_at: string
          status: string
          subject_name: string
          teacher_membership_id: string
          updated_at: string
          updated_by_membership_id: string
          weekday: number
        }
        ComputedFields: never
        Insert: {
          academic_year_id: string
          created_at?: string
          created_by_membership_id: string
          effective_from: string
          effective_until?: string | null
          ends_at: string
          id?: string
          room_label?: string
          school_id: string
          section_id: string
          starts_at: string
          status?: string
          subject_name: string
          teacher_membership_id: string
          updated_at?: string
          updated_by_membership_id: string
          weekday: number
        }
        Update: {
          academic_year_id?: string
          created_at?: string
          created_by_membership_id?: string
          effective_from?: string
          effective_until?: string | null
          ends_at?: string
          id?: string
          room_label?: string
          school_id?: string
          section_id?: string
          starts_at?: string
          status?: string
          subject_name?: string
          teacher_membership_id?: string
          updated_at?: string
          updated_by_membership_id?: string
          weekday?: number
        }
        Relationships: [
          {
            foreignKeyName: "school_schedule_creator_school_fk"
            columns: ["created_by_membership_id", "school_id"]
            isOneToOne: false
            referencedRelation: "school_memberships"
            referencedColumns: ["id", "school_id"]
          },
          {
            foreignKeyName: "school_schedule_entries_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "school_schedule_section_school_fk"
            columns: ["section_id", "school_id"]
            isOneToOne: false
            referencedRelation: "school_sections"
            referencedColumns: ["id", "school_id"]
          },
          {
            foreignKeyName: "school_schedule_teacher_school_fk"
            columns: ["teacher_membership_id", "school_id"]
            isOneToOne: false
            referencedRelation: "school_memberships"
            referencedColumns: ["id", "school_id"]
          },
          {
            foreignKeyName: "school_schedule_updater_school_fk"
            columns: ["updated_by_membership_id", "school_id"]
            isOneToOne: false
            referencedRelation: "school_memberships"
            referencedColumns: ["id", "school_id"]
          },
          {
            foreignKeyName: "school_schedule_year_school_fk"
            columns: ["academic_year_id", "school_id"]
            isOneToOne: false
            referencedRelation: "school_academic_years"
            referencedColumns: ["id", "school_id"]
          },
        ]
      }
      school_sections: {
        Row: {
          academic_year_id: string
          created_at: string
          grade_label: string
          homeroom_teacher_id: string | null
          id: string
          school_id: string
          section_name: string
        }
        ComputedFields: never
        Insert: {
          academic_year_id: string
          created_at?: string
          grade_label: string
          homeroom_teacher_id?: string | null
          id?: string
          school_id: string
          section_name: string
        }
        Update: {
          academic_year_id?: string
          created_at?: string
          grade_label?: string
          homeroom_teacher_id?: string | null
          id?: string
          school_id?: string
          section_name?: string
        }
        Relationships: [
          {
            foreignKeyName: "school_sections_academic_year_id_fkey"
            columns: ["academic_year_id"]
            isOneToOne: false
            referencedRelation: "school_academic_years"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "school_sections_academic_year_id_school_id_fkey"
            columns: ["academic_year_id", "school_id"]
            isOneToOne: false
            referencedRelation: "school_academic_years"
            referencedColumns: ["id", "school_id"]
          },
          {
            foreignKeyName: "school_sections_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      school_staff_attendance: {
        Row: {
          attendance_date: string
          attendance_status: string
          created_at: string
          id: string
          note: string | null
          recorded_by_membership_id: string
          school_id: string
          staff_membership_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          attendance_date: string
          attendance_status: string
          created_at?: string
          id?: string
          note?: string | null
          recorded_by_membership_id: string
          school_id: string
          staff_membership_id: string
          updated_at?: string
        }
        Update: {
          attendance_date?: string
          attendance_status?: string
          created_at?: string
          id?: string
          note?: string | null
          recorded_by_membership_id?: string
          school_id?: string
          staff_membership_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "school_staff_attendance_recorded_by_membership_id_school_i_fkey"
            columns: ["recorded_by_membership_id", "school_id"]
            isOneToOne: false
            referencedRelation: "school_memberships"
            referencedColumns: ["id", "school_id"]
          },
          {
            foreignKeyName: "school_staff_attendance_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "school_staff_attendance_staff_membership_id_school_id_fkey"
            columns: ["staff_membership_id", "school_id"]
            isOneToOne: false
            referencedRelation: "school_memberships"
            referencedColumns: ["id", "school_id"]
          },
        ]
      }
      school_staff_change_requests: {
        Row: {
          created_at: string
          id: string
          reason: string
          request_type: string
          requested_details: NonNullable<Json>
          requested_role: string | null
          requester_membership_id: string
          review_note: string | null
          reviewed_at: string | null
          reviewed_by_user_id: string | null
          school_id: string
          status: string
          target_membership_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          reason: string
          request_type: string
          requested_details?: NonNullable<Json>
          requested_role?: string | null
          requester_membership_id: string
          review_note?: string | null
          reviewed_at?: string | null
          reviewed_by_user_id?: string | null
          school_id: string
          status?: string
          target_membership_id: string
        }
        Update: {
          created_at?: string
          id?: string
          reason?: string
          request_type?: string
          requested_details?: NonNullable<Json>
          requested_role?: string | null
          requester_membership_id?: string
          review_note?: string | null
          reviewed_at?: string | null
          reviewed_by_user_id?: string | null
          school_id?: string
          status?: string
          target_membership_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "school_staff_change_requests_requester_membership_id_schoo_fkey"
            columns: ["requester_membership_id", "school_id"]
            isOneToOne: false
            referencedRelation: "school_memberships"
            referencedColumns: ["id", "school_id"]
          },
          {
            foreignKeyName: "school_staff_change_requests_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "school_staff_change_requests_target_membership_id_school_i_fkey"
            columns: ["target_membership_id", "school_id"]
            isOneToOne: false
            referencedRelation: "school_memberships"
            referencedColumns: ["id", "school_id"]
          },
        ]
      }
      school_staff_conduct_reports: {
        Row: {
          created_at: string
          description: string
          id: string
          manager_note: string | null
          report_type: string
          reviewed_at: string | null
          reviewed_by_membership_id: string | null
          school_id: string
          severity: string
          status: string
          submitted_by_membership_id: string
          target_teacher_membership_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description: string
          id?: string
          manager_note?: string | null
          report_type: string
          reviewed_at?: string | null
          reviewed_by_membership_id?: string | null
          school_id: string
          severity?: string
          status?: string
          submitted_by_membership_id: string
          target_teacher_membership_id: string
        }
        Update: {
          created_at?: string
          description?: string
          id?: string
          manager_note?: string | null
          report_type?: string
          reviewed_at?: string | null
          reviewed_by_membership_id?: string | null
          school_id?: string
          severity?: string
          status?: string
          submitted_by_membership_id?: string
          target_teacher_membership_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "school_staff_conduct_reports_reviewed_by_membership_id_sch_fkey"
            columns: ["reviewed_by_membership_id", "school_id"]
            isOneToOne: false
            referencedRelation: "school_memberships"
            referencedColumns: ["id", "school_id"]
          },
          {
            foreignKeyName: "school_staff_conduct_reports_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "school_staff_conduct_reports_submitted_by_membership_id_sc_fkey"
            columns: ["submitted_by_membership_id", "school_id"]
            isOneToOne: false
            referencedRelation: "school_memberships"
            referencedColumns: ["id", "school_id"]
          },
          {
            foreignKeyName: "school_staff_conduct_reports_target_teacher_membership_id__fkey"
            columns: ["target_teacher_membership_id", "school_id"]
            isOneToOne: false
            referencedRelation: "school_memberships"
            referencedColumns: ["id", "school_id"]
          },
        ]
      }
      school_staff_evaluations: {
        Row: {
          created_at: string
          evaluation_type: string
          id: string
          notes: string
          period_end: string | null
          period_start: string | null
          rating: number
          reviewer_membership_id: string
          school_id: string
          target_membership_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          evaluation_type: string
          id?: string
          notes: string
          period_end?: string | null
          period_start?: string | null
          rating: number
          reviewer_membership_id: string
          school_id: string
          target_membership_id: string
        }
        Update: {
          created_at?: string
          evaluation_type?: string
          id?: string
          notes?: string
          period_end?: string | null
          period_start?: string | null
          rating?: number
          reviewer_membership_id?: string
          school_id?: string
          target_membership_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "school_staff_evaluations_reviewer_membership_id_school_id_fkey"
            columns: ["reviewer_membership_id", "school_id"]
            isOneToOne: false
            referencedRelation: "school_memberships"
            referencedColumns: ["id", "school_id"]
          },
          {
            foreignKeyName: "school_staff_evaluations_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "school_staff_evaluations_target_membership_id_school_id_fkey"
            columns: ["target_membership_id", "school_id"]
            isOneToOne: false
            referencedRelation: "school_memberships"
            referencedColumns: ["id", "school_id"]
          },
        ]
      }
      school_staff_hr_audit_events: {
        Row: {
          actor_membership_id: string
          created_at: string
          event_type: string
          id: string
          new_data: Json | null
          old_data: Json | null
          record_id: string
          school_id: string
          subject_membership_id: string
        }
        ComputedFields: never
        Insert: {
          actor_membership_id: string
          created_at?: string
          event_type: string
          id?: string
          new_data?: Json | null
          old_data?: Json | null
          record_id: string
          school_id: string
          subject_membership_id: string
        }
        Update: {
          actor_membership_id?: string
          created_at?: string
          event_type?: string
          id?: string
          new_data?: Json | null
          old_data?: Json | null
          record_id?: string
          school_id?: string
          subject_membership_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "school_staff_hr_audit_events_actor_membership_id_school_id_fkey"
            columns: ["actor_membership_id", "school_id"]
            isOneToOne: false
            referencedRelation: "school_memberships"
            referencedColumns: ["id", "school_id"]
          },
          {
            foreignKeyName: "school_staff_hr_audit_events_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "school_staff_hr_audit_events_subject_membership_id_school__fkey"
            columns: ["subject_membership_id", "school_id"]
            isOneToOne: false
            referencedRelation: "school_memberships"
            referencedColumns: ["id", "school_id"]
          },
        ]
      }
      school_staff_leave_requests: {
        Row: {
          end_date: string
          id: string
          leave_type: string
          reason: string
          review_note: string | null
          reviewed_at: string | null
          reviewed_by_membership_id: string | null
          school_id: string
          staff_membership_id: string
          start_date: string
          status: string
          submitted_at: string
        }
        ComputedFields: never
        Insert: {
          end_date: string
          id?: string
          leave_type: string
          reason: string
          review_note?: string | null
          reviewed_at?: string | null
          reviewed_by_membership_id?: string | null
          school_id: string
          staff_membership_id: string
          start_date: string
          status?: string
          submitted_at?: string
        }
        Update: {
          end_date?: string
          id?: string
          leave_type?: string
          reason?: string
          review_note?: string | null
          reviewed_at?: string | null
          reviewed_by_membership_id?: string | null
          school_id?: string
          staff_membership_id?: string
          start_date?: string
          status?: string
          submitted_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "school_staff_leave_requests_reviewed_by_membership_id_scho_fkey"
            columns: ["reviewed_by_membership_id", "school_id"]
            isOneToOne: false
            referencedRelation: "school_memberships"
            referencedColumns: ["id", "school_id"]
          },
          {
            foreignKeyName: "school_staff_leave_requests_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "school_staff_leave_requests_staff_membership_id_school_id_fkey"
            columns: ["staff_membership_id", "school_id"]
            isOneToOne: false
            referencedRelation: "school_memberships"
            referencedColumns: ["id", "school_id"]
          },
        ]
      }
      school_staff_task_comments: {
        Row: {
          author_membership_id: string
          body: string
          created_at: string
          id: string
          school_id: string
          task_id: string
        }
        ComputedFields: never
        Insert: {
          author_membership_id: string
          body: string
          created_at?: string
          id?: string
          school_id: string
          task_id: string
        }
        Update: {
          author_membership_id?: string
          body?: string
          created_at?: string
          id?: string
          school_id?: string
          task_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "school_staff_task_comments_author_membership_id_school_id_fkey"
            columns: ["author_membership_id", "school_id"]
            isOneToOne: false
            referencedRelation: "school_memberships"
            referencedColumns: ["id", "school_id"]
          },
          {
            foreignKeyName: "school_staff_task_comments_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "school_staff_task_comments_task_id_school_id_fkey"
            columns: ["task_id", "school_id"]
            isOneToOne: false
            referencedRelation: "school_staff_tasks"
            referencedColumns: ["id", "school_id"]
          },
        ]
      }
      school_staff_tasks: {
        Row: {
          assigned_by_membership_id: string
          assigned_to_membership_id: string
          created_at: string
          description: string | null
          due_date: string | null
          id: string
          priority: string
          response: string | null
          school_id: string
          status: string
          submitted_at: string | null
          task_type: string
          title: string
          updated_at: string
          verified_at: string | null
          verified_by_membership_id: string | null
        }
        ComputedFields: never
        Insert: {
          assigned_by_membership_id: string
          assigned_to_membership_id: string
          created_at?: string
          description?: string | null
          due_date?: string | null
          id?: string
          priority?: string
          response?: string | null
          school_id: string
          status?: string
          submitted_at?: string | null
          task_type: string
          title: string
          updated_at?: string
          verified_at?: string | null
          verified_by_membership_id?: string | null
        }
        Update: {
          assigned_by_membership_id?: string
          assigned_to_membership_id?: string
          created_at?: string
          description?: string | null
          due_date?: string | null
          id?: string
          priority?: string
          response?: string | null
          school_id?: string
          status?: string
          submitted_at?: string | null
          task_type?: string
          title?: string
          updated_at?: string
          verified_at?: string | null
          verified_by_membership_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "school_staff_tasks_assigned_by_membership_id_school_id_fkey"
            columns: ["assigned_by_membership_id", "school_id"]
            isOneToOne: false
            referencedRelation: "school_memberships"
            referencedColumns: ["id", "school_id"]
          },
          {
            foreignKeyName: "school_staff_tasks_assigned_to_membership_id_school_id_fkey"
            columns: ["assigned_to_membership_id", "school_id"]
            isOneToOne: false
            referencedRelation: "school_memberships"
            referencedColumns: ["id", "school_id"]
          },
          {
            foreignKeyName: "school_staff_tasks_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "school_staff_tasks_verified_by_membership_id_school_id_fkey"
            columns: ["verified_by_membership_id", "school_id"]
            isOneToOne: false
            referencedRelation: "school_memberships"
            referencedColumns: ["id", "school_id"]
          },
        ]
      }
      school_student_id_reservations: {
        Row: {
          grade_label: string
          reserved_at: string
          reserved_by: string
          school_id: string
          student_number: number
          used_at: string | null
          used_by_user_id: string | null
        }
        ComputedFields: never
        Insert: {
          grade_label: string
          reserved_at?: string
          reserved_by: string
          school_id: string
          student_number: number
          used_at?: string | null
          used_by_user_id?: string | null
        }
        Update: {
          grade_label?: string
          reserved_at?: string
          reserved_by?: string
          school_id?: string
          student_number?: number
          used_at?: string | null
          used_by_user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "school_student_id_reservations_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      school_student_id_sequences: {
        Row: {
          grade_label: string
          next_number: number
          school_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          grade_label: string
          next_number?: number
          school_id: string
          updated_at?: string
        }
        Update: {
          grade_label?: string
          next_number?: number
          school_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "school_student_id_sequences_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      school_student_invoices: {
        Row: {
          academic_year_id: string
          amount: number
          balance: number
          created_at: string
          created_by: string | null
          currency: string
          description: string
          due_date: string | null
          fee_structure_id: string
          id: string
          invoice_number: string
          paid_amount: number
          published_at: string | null
          published_by: string | null
          school_id: string
          status: string
          student_membership_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          academic_year_id: string
          amount: number
          balance: number
          created_at?: string
          created_by?: string | null
          currency?: string
          description: string
          due_date?: string | null
          fee_structure_id: string
          id?: string
          invoice_number: string
          paid_amount?: number
          published_at?: string | null
          published_by?: string | null
          school_id: string
          status?: string
          student_membership_id: string
          updated_at?: string
        }
        Update: {
          academic_year_id?: string
          amount?: number
          balance?: number
          created_at?: string
          created_by?: string | null
          currency?: string
          description?: string
          due_date?: string | null
          fee_structure_id?: string
          id?: string
          invoice_number?: string
          paid_amount?: number
          published_at?: string | null
          published_by?: string | null
          school_id?: string
          status?: string
          student_membership_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "school_student_invoices_academic_year_id_school_id_fkey"
            columns: ["academic_year_id", "school_id"]
            isOneToOne: false
            referencedRelation: "school_academic_years"
            referencedColumns: ["id", "school_id"]
          },
          {
            foreignKeyName: "school_student_invoices_fee_structure_id_school_id_fkey"
            columns: ["fee_structure_id", "school_id"]
            isOneToOne: false
            referencedRelation: "school_fee_structures"
            referencedColumns: ["id", "school_id"]
          },
          {
            foreignKeyName: "school_student_invoices_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "school_student_invoices_student_membership_id_school_id_fkey"
            columns: ["student_membership_id", "school_id"]
            isOneToOne: false
            referencedRelation: "school_memberships"
            referencedColumns: ["id", "school_id"]
          },
        ]
      }
      school_student_marks: {
        Row: {
          assessment_id: string
          created_at: string
          entered_by_membership_id: string
          id: string
          school_id: string
          score: number
          status: string
          student_membership_id: string
          teacher_note: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          assessment_id: string
          created_at?: string
          entered_by_membership_id: string
          id?: string
          school_id: string
          score: number
          status?: string
          student_membership_id: string
          teacher_note?: string | null
          updated_at?: string
        }
        Update: {
          assessment_id?: string
          created_at?: string
          entered_by_membership_id?: string
          id?: string
          school_id?: string
          score?: number
          status?: string
          student_membership_id?: string
          teacher_note?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "school_student_marks_assessment_id_school_id_fkey"
            columns: ["assessment_id", "school_id"]
            isOneToOne: false
            referencedRelation: "school_assessments"
            referencedColumns: ["id", "school_id"]
          },
          {
            foreignKeyName: "school_student_marks_entered_by_membership_id_school_id_fkey"
            columns: ["entered_by_membership_id", "school_id"]
            isOneToOne: false
            referencedRelation: "school_memberships"
            referencedColumns: ["id", "school_id"]
          },
          {
            foreignKeyName: "school_student_marks_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "school_student_marks_student_membership_id_school_id_fkey"
            columns: ["student_membership_id", "school_id"]
            isOneToOne: false
            referencedRelation: "school_memberships"
            referencedColumns: ["id", "school_id"]
          },
        ]
      }
      school_student_section_history: {
        Row: {
          created_at: string
          effective_from: string
          effective_to: string | null
          grade_label: string
          id: string
          school_id: string
          section_id: string | null
          student_membership_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          effective_from: string
          effective_to?: string | null
          grade_label: string
          id?: string
          school_id: string
          section_id?: string | null
          student_membership_id: string
        }
        Update: {
          created_at?: string
          effective_from?: string
          effective_to?: string | null
          grade_label?: string
          id?: string
          school_id?: string
          section_id?: string | null
          student_membership_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "school_student_section_histor_student_membership_id_school_fkey"
            columns: ["student_membership_id", "school_id"]
            isOneToOne: false
            referencedRelation: "school_memberships"
            referencedColumns: ["id", "school_id"]
          },
          {
            foreignKeyName: "school_student_section_history_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "school_student_section_history_section_id_school_id_fkey"
            columns: ["section_id", "school_id"]
            isOneToOne: false
            referencedRelation: "school_sections"
            referencedColumns: ["id", "school_id"]
          },
        ]
      }
      school_subjects: {
        Row: {
          academic_year_id: string
          active: boolean
          created_at: string
          created_by: string | null
          grade_label: string
          id: string
          school_id: string
          subject_name: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          academic_year_id: string
          active?: boolean
          created_at?: string
          created_by?: string | null
          grade_label: string
          id?: string
          school_id: string
          subject_name: string
          updated_at?: string
        }
        Update: {
          academic_year_id?: string
          active?: boolean
          created_at?: string
          created_by?: string | null
          grade_label?: string
          id?: string
          school_id?: string
          subject_name?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "school_subjects_academic_year_id_school_id_fkey"
            columns: ["academic_year_id", "school_id"]
            isOneToOne: false
            referencedRelation: "school_academic_years"
            referencedColumns: ["id", "school_id"]
          },
          {
            foreignKeyName: "school_subjects_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      school_teacher_assignment_recommendations: {
        Row: {
          created_at: string
          current_assignment_id: string | null
          id: string
          manager_note: string | null
          reason: string
          recommendation_type: string
          requested_assignment_kind: string | null
          requested_section_id: string | null
          requested_subject_name: string | null
          reviewed_at: string | null
          reviewed_by_membership_id: string | null
          school_id: string
          status: string
          submitted_by_membership_id: string
          teacher_membership_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          current_assignment_id?: string | null
          id?: string
          manager_note?: string | null
          reason: string
          recommendation_type: string
          requested_assignment_kind?: string | null
          requested_section_id?: string | null
          requested_subject_name?: string | null
          reviewed_at?: string | null
          reviewed_by_membership_id?: string | null
          school_id: string
          status?: string
          submitted_by_membership_id: string
          teacher_membership_id: string
        }
        Update: {
          created_at?: string
          current_assignment_id?: string | null
          id?: string
          manager_note?: string | null
          reason?: string
          recommendation_type?: string
          requested_assignment_kind?: string | null
          requested_section_id?: string | null
          requested_subject_name?: string | null
          reviewed_at?: string | null
          reviewed_by_membership_id?: string | null
          school_id?: string
          status?: string
          submitted_by_membership_id?: string
          teacher_membership_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "school_teacher_assignment_rec_requested_section_id_school__fkey"
            columns: ["requested_section_id", "school_id"]
            isOneToOne: false
            referencedRelation: "school_sections"
            referencedColumns: ["id", "school_id"]
          },
          {
            foreignKeyName: "school_teacher_assignment_rec_reviewed_by_membership_id_sc_fkey"
            columns: ["reviewed_by_membership_id", "school_id"]
            isOneToOne: false
            referencedRelation: "school_memberships"
            referencedColumns: ["id", "school_id"]
          },
          {
            foreignKeyName: "school_teacher_assignment_rec_submitted_by_membership_id_s_fkey"
            columns: ["submitted_by_membership_id", "school_id"]
            isOneToOne: false
            referencedRelation: "school_memberships"
            referencedColumns: ["id", "school_id"]
          },
          {
            foreignKeyName: "school_teacher_assignment_rec_teacher_membership_id_school_fkey"
            columns: ["teacher_membership_id", "school_id"]
            isOneToOne: false
            referencedRelation: "school_memberships"
            referencedColumns: ["id", "school_id"]
          },
          {
            foreignKeyName: "school_teacher_assignment_recommendations_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      school_teacher_assignments: {
        Row: {
          assignment_kind: string
          created_at: string
          created_by: string | null
          id: string
          school_id: string
          section_id: string
          subject_name: string
          teacher_membership_id: string
        }
        ComputedFields: never
        Insert: {
          assignment_kind?: string
          created_at?: string
          created_by?: string | null
          id?: string
          school_id: string
          section_id: string
          subject_name: string
          teacher_membership_id: string
        }
        Update: {
          assignment_kind?: string
          created_at?: string
          created_by?: string | null
          id?: string
          school_id?: string
          section_id?: string
          subject_name?: string
          teacher_membership_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "school_teacher_assignments_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "school_teacher_assignments_section_id_school_id_fkey"
            columns: ["section_id", "school_id"]
            isOneToOne: false
            referencedRelation: "school_sections"
            referencedColumns: ["id", "school_id"]
          },
          {
            foreignKeyName: "school_teacher_assignments_teacher_membership_id_school_id_fkey"
            columns: ["teacher_membership_id", "school_id"]
            isOneToOne: false
            referencedRelation: "school_memberships"
            referencedColumns: ["id", "school_id"]
          },
        ]
      }
      school_term_result_events: {
        Row: {
          actor_user_id: string | null
          after_data: Json | null
          before_data: Json | null
          created_at: string
          event_type: string
          grade_label: string
          id: string
          reason: string | null
          result_id: string
          school_id: string
          section_id: string
          student_membership_id: string
          subject_name: string
          term_id: string
        }
        ComputedFields: never
        Insert: {
          actor_user_id?: string | null
          after_data?: Json | null
          before_data?: Json | null
          created_at?: string
          event_type: string
          grade_label: string
          id?: string
          reason?: string | null
          result_id: string
          school_id: string
          section_id: string
          student_membership_id: string
          subject_name: string
          term_id: string
        }
        Update: {
          actor_user_id?: string | null
          after_data?: Json | null
          before_data?: Json | null
          created_at?: string
          event_type?: string
          grade_label?: string
          id?: string
          reason?: string | null
          result_id?: string
          school_id?: string
          section_id?: string
          student_membership_id?: string
          subject_name?: string
          term_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "school_term_result_events_result_id_fkey"
            columns: ["result_id"]
            isOneToOne: false
            referencedRelation: "school_term_results"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "school_term_result_events_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "school_term_result_events_section_id_school_id_fkey"
            columns: ["section_id", "school_id"]
            isOneToOne: false
            referencedRelation: "school_sections"
            referencedColumns: ["id", "school_id"]
          },
          {
            foreignKeyName: "school_term_result_events_student_membership_id_school_id_fkey"
            columns: ["student_membership_id", "school_id"]
            isOneToOne: false
            referencedRelation: "school_memberships"
            referencedColumns: ["id", "school_id"]
          },
          {
            foreignKeyName: "school_term_result_events_term_id_school_id_fkey"
            columns: ["term_id", "school_id"]
            isOneToOne: false
            referencedRelation: "school_terms"
            referencedColumns: ["id", "school_id"]
          },
        ]
      }
      school_term_results: {
        Row: {
          average_score: number | null
          calculated_at: string | null
          created_at: string
          grade_label: string
          id: string
          letter_grade: string | null
          overall_average_score: number | null
          overall_rank_position: number | null
          published_at: string | null
          published_by: string | null
          rank_position: number | null
          school_id: string
          section_id: string
          status: string
          student_membership_id: string
          subject_name: string
          term_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          average_score?: number | null
          calculated_at?: string | null
          created_at?: string
          grade_label: string
          id?: string
          letter_grade?: string | null
          overall_average_score?: number | null
          overall_rank_position?: number | null
          published_at?: string | null
          published_by?: string | null
          rank_position?: number | null
          school_id: string
          section_id: string
          status?: string
          student_membership_id: string
          subject_name: string
          term_id: string
          updated_at?: string
        }
        Update: {
          average_score?: number | null
          calculated_at?: string | null
          created_at?: string
          grade_label?: string
          id?: string
          letter_grade?: string | null
          overall_average_score?: number | null
          overall_rank_position?: number | null
          published_at?: string | null
          published_by?: string | null
          rank_position?: number | null
          school_id?: string
          section_id?: string
          status?: string
          student_membership_id?: string
          subject_name?: string
          term_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "school_term_results_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "school_term_results_section_id_school_id_fkey"
            columns: ["section_id", "school_id"]
            isOneToOne: false
            referencedRelation: "school_sections"
            referencedColumns: ["id", "school_id"]
          },
          {
            foreignKeyName: "school_term_results_student_membership_id_school_id_fkey"
            columns: ["student_membership_id", "school_id"]
            isOneToOne: false
            referencedRelation: "school_memberships"
            referencedColumns: ["id", "school_id"]
          },
          {
            foreignKeyName: "school_term_results_term_id_school_id_fkey"
            columns: ["term_id", "school_id"]
            isOneToOne: false
            referencedRelation: "school_terms"
            referencedColumns: ["id", "school_id"]
          },
        ]
      }
      school_terms: {
        Row: {
          academic_year_id: string
          created_at: string
          ends_on: string
          id: string
          name: string
          school_id: string
          starts_on: string
          term_number: number
        }
        ComputedFields: never
        Insert: {
          academic_year_id: string
          created_at?: string
          ends_on: string
          id?: string
          name: string
          school_id: string
          starts_on: string
          term_number: number
        }
        Update: {
          academic_year_id?: string
          created_at?: string
          ends_on?: string
          id?: string
          name?: string
          school_id?: string
          starts_on?: string
          term_number?: number
        }
        Relationships: [
          {
            foreignKeyName: "school_terms_academic_year_id_school_id_fkey"
            columns: ["academic_year_id", "school_id"]
            isOneToOne: false
            referencedRelation: "school_academic_years"
            referencedColumns: ["id", "school_id"]
          },
          {
            foreignKeyName: "school_terms_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      schools: {
        Row: {
          created_at: string
          created_by: string
          id: string
          name: string
          network_id: string
          school_code: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by: string
          id?: string
          name: string
          network_id: string
          school_code: string
          status?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string
          id?: string
          name?: string
          network_id?: string
          school_code?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "schools_network_id_fkey"
            columns: ["network_id"]
            isOneToOne: false
            referencedRelation: "school_networks"
            referencedColumns: ["id"]
          },
        ]
      }
      season_history: {
        Row: {
          conversion_rate: number
          ended_at: string
          ended_by: string | null
          id: string
          reason: string | null
          results: NonNullable<Json>
          season_name: string
          season_number: number
          started_at: string
          top_user_id: string | null
          top_user_name: string | null
          total_users: number
          total_xp: number
        }
        ComputedFields: never
        Insert: {
          conversion_rate?: number
          ended_at?: string
          ended_by?: string | null
          id?: string
          reason?: string | null
          results?: NonNullable<Json>
          season_name: string
          season_number: number
          started_at: string
          top_user_id?: string | null
          top_user_name?: string | null
          total_users?: number
          total_xp?: number
        }
        Update: {
          conversion_rate?: number
          ended_at?: string
          ended_by?: string | null
          id?: string
          reason?: string | null
          results?: NonNullable<Json>
          season_name?: string
          season_number?: number
          started_at?: string
          top_user_id?: string | null
          top_user_name?: string | null
          total_users?: number
          total_xp?: number
        }
        Relationships: []
      }
      season_runtime_state: {
        Row: {
          current_season_name: string
          id: number
          season_number: number
          started_at: string
        }
        ComputedFields: never
        Insert: {
          current_season_name?: string
          id?: number
          season_number?: number
          started_at?: string
        }
        Update: {
          current_season_name?: string
          id?: number
          season_number?: number
          started_at?: string
        }
        Relationships: []
      }
      social_post_comments: {
        Row: {
          content: string
          created_at: string
          id: string
          post_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          content: string
          created_at?: string
          id?: string
          post_id: string
          user_id: string
        }
        Update: {
          content?: string
          created_at?: string
          id?: string
          post_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "social_post_comments_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "social_posts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "social_post_comments_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      social_post_likes: {
        Row: {
          created_at: string
          id: string
          post_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          post_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          post_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "social_post_likes_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "social_posts"
            referencedColumns: ["id"]
          },
        ]
      }
      social_post_reactions: {
        Row: {
          created_at: string
          id: string
          post_id: string
          reaction_type: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          post_id: string
          reaction_type?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          post_id?: string
          reaction_type?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "social_post_reactions_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "social_posts"
            referencedColumns: ["id"]
          },
        ]
      }
      social_posts: {
        Row: {
          author_id: string
          content: string
          created_at: string
          id: string
          image_url: string | null
          metadata: Json | null
          post_type: string
          shared_post_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          author_id: string
          content: string
          created_at?: string
          id?: string
          image_url?: string | null
          metadata?: Json | null
          post_type?: string
          shared_post_id?: string | null
          updated_at?: string
        }
        Update: {
          author_id?: string
          content?: string
          created_at?: string
          id?: string
          image_url?: string | null
          metadata?: Json | null
          post_type?: string
          shared_post_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "social_posts_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "social_posts_shared_post_id_fkey"
            columns: ["shared_post_id"]
            isOneToOne: false
            referencedRelation: "social_posts"
            referencedColumns: ["id"]
          },
        ]
      }
      store_items: {
        Row: {
          created_at: string
          currency: string
          description: string
          id: string
          is_active: boolean
          name: string
          preview: string
          price: number
          rarity: string
          section: string
          unlock_level: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          currency?: string
          description?: string
          id?: string
          is_active?: boolean
          name: string
          preview?: string
          price?: number
          rarity?: string
          section: string
          unlock_level?: number
        }
        Update: {
          created_at?: string
          currency?: string
          description?: string
          id?: string
          is_active?: boolean
          name?: string
          preview?: string
          price?: number
          rarity?: string
          section?: string
          unlock_level?: number
        }
        Relationships: []
      }
      student_exam_targets: {
        Row: {
          created_at: string
          exam_date: string
          exam_name: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          exam_date: string
          exam_name: string
          user_id: string
        }
        Update: {
          created_at?: string
          exam_date?: string
          exam_name?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "student_exam_targets_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      study_call_participants: {
        Row: {
          created_at: string
          invited_by: string
          responded_at: string | null
          room_id: string
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          invited_by: string
          responded_at?: string | null
          room_id: string
          status?: string
          user_id: string
        }
        Update: {
          created_at?: string
          invited_by?: string
          responded_at?: string | null
          room_id?: string
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "study_call_participants_room_id_fkey"
            columns: ["room_id"]
            isOneToOne: false
            referencedRelation: "study_call_rooms"
            referencedColumns: ["id"]
          },
        ]
      }
      study_call_rooms: {
        Row: {
          created_at: string
          created_by: string
          ended_at: string | null
          id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by: string
          ended_at?: string | null
          id?: string
        }
        Update: {
          created_at?: string
          created_by?: string
          ended_at?: string | null
          id?: string
        }
        Relationships: []
      }
      study_competitions: {
        Row: {
          created_at: string
          created_by: string
          end_time: string | null
          id: string
          name: string
          start_time: string
          status: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by: string
          end_time?: string | null
          id?: string
          name: string
          start_time?: string
          status?: string
        }
        Update: {
          created_at?: string
          created_by?: string
          end_time?: string | null
          id?: string
          name?: string
          start_time?: string
          status?: string
        }
        Relationships: []
      }
      study_live_status: {
        Row: {
          current_session_start: string | null
          is_studying: boolean
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          current_session_start?: string | null
          is_studying?: boolean
          updated_at?: string
          user_id: string
        }
        Update: {
          current_session_start?: string | null
          is_studying?: boolean
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      study_participants: {
        Row: {
          competition_id: string
          id: string
          joined_at: string
          total_study_time: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          competition_id: string
          id?: string
          joined_at?: string
          total_study_time?: number
          user_id: string
        }
        Update: {
          competition_id?: string
          id?: string
          joined_at?: string
          total_study_time?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "study_participants_competition_id_fkey"
            columns: ["competition_id"]
            isOneToOne: false
            referencedRelation: "study_competitions"
            referencedColumns: ["id"]
          },
        ]
      }
      study_plans: {
        Row: {
          completed: boolean
          created_at: string
          id: string
          notes: string | null
          priority: string
          scheduled_date: string
          subject: string
          topic: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          completed?: boolean
          created_at?: string
          id?: string
          notes?: string | null
          priority?: string
          scheduled_date: string
          subject: string
          topic: string
          updated_at?: string
          user_id: string
        }
        Update: {
          completed?: boolean
          created_at?: string
          id?: string
          notes?: string | null
          priority?: string
          scheduled_date?: string
          subject?: string
          topic?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      study_sessions: {
        Row: {
          competition_id: string | null
          created_at: string
          duration: number | null
          end_time: string | null
          id: string
          mode: string | null
          paused_at: string | null
          paused_seconds: number
          planned_duration: number | null
          start_time: string
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          competition_id?: string | null
          created_at?: string
          duration?: number | null
          end_time?: string | null
          id?: string
          mode?: string | null
          paused_at?: string | null
          paused_seconds?: number
          planned_duration?: number | null
          start_time?: string
          status?: string
          user_id: string
        }
        Update: {
          competition_id?: string | null
          created_at?: string
          duration?: number | null
          end_time?: string | null
          id?: string
          mode?: string | null
          paused_at?: string | null
          paused_seconds?: number
          planned_duration?: number | null
          start_time?: string
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "study_sessions_competition_id_fkey"
            columns: ["competition_id"]
            isOneToOne: false
            referencedRelation: "study_competitions"
            referencedColumns: ["id"]
          },
        ]
      }
      study_settings: {
        Row: {
          auto_start_break: boolean
          default_break_time: number
          default_study_time: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          auto_start_break?: boolean
          default_break_time?: number
          default_study_time?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          auto_start_break?: boolean
          default_break_time?: number
          default_study_time?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      study_tasks: {
        Row: {
          completed: boolean
          created_at: string
          id: string
          task_title: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          completed?: boolean
          created_at?: string
          id?: string
          task_title: string
          user_id: string
        }
        Update: {
          completed?: boolean
          created_at?: string
          id?: string
          task_title?: string
          user_id?: string
        }
        Relationships: []
      }
      support_request_statuses: {
        Row: {
          post_id: string
          status: string
          updated_at: string
          updated_by: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          post_id: string
          status?: string
          updated_at?: string
          updated_by?: string | null
          user_id: string
        }
        Update: {
          post_id?: string
          status?: string
          updated_at?: string
          updated_by?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "support_request_statuses_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: true
            referencedRelation: "social_posts"
            referencedColumns: ["id"]
          },
        ]
      }
      topic_progress: {
        Row: {
          accuracy_percentage: number
          completion_percentage: number
          created_at: string
          id: string
          last_practiced: string | null
          questions_attempted: number
          questions_correct: number
          subject: string
          topic: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          accuracy_percentage?: number
          completion_percentage?: number
          created_at?: string
          id?: string
          last_practiced?: string | null
          questions_attempted?: number
          questions_correct?: number
          subject: string
          topic: string
          updated_at?: string
          user_id: string
        }
        Update: {
          accuracy_percentage?: number
          completion_percentage?: number
          created_at?: string
          id?: string
          last_practiced?: string | null
          questions_attempted?: number
          questions_correct?: number
          subject?: string
          topic?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      tournament_participants: {
        Row: {
          id: string
          rank: number | null
          registered_at: string
          score: number | null
          tournament_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          rank?: number | null
          registered_at?: string
          score?: number | null
          tournament_id: string
          user_id: string
        }
        Update: {
          id?: string
          rank?: number | null
          registered_at?: string
          score?: number | null
          tournament_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "tournament_participants_tournament_id_fkey"
            columns: ["tournament_id"]
            isOneToOne: false
            referencedRelation: "tournaments"
            referencedColumns: ["id"]
          },
        ]
      }
      tournaments: {
        Row: {
          created_at: string
          created_by: string
          description: string | null
          difficulty: string | null
          end_time: string
          entry_fee_coins: number | null
          entry_fee_gems: number | null
          id: string
          max_participants: number | null
          name: string
          prize_coins: number | null
          prize_description: string | null
          prize_gems: number | null
          start_time: string
          status: string
          subject: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by: string
          description?: string | null
          difficulty?: string | null
          end_time: string
          entry_fee_coins?: number | null
          entry_fee_gems?: number | null
          id?: string
          max_participants?: number | null
          name: string
          prize_coins?: number | null
          prize_description?: string | null
          prize_gems?: number | null
          start_time: string
          status?: string
          subject?: string | null
        }
        Update: {
          created_at?: string
          created_by?: string
          description?: string | null
          difficulty?: string | null
          end_time?: string
          entry_fee_coins?: number | null
          entry_fee_gems?: number | null
          id?: string
          max_participants?: number | null
          name?: string
          prize_coins?: number | null
          prize_description?: string | null
          prize_gems?: number | null
          start_time?: string
          status?: string
          subject?: string | null
        }
        Relationships: []
      }
      transactions: {
        Row: {
          amount: number
          created_at: string
          id: string
          receiver_id: string | null
          sender_id: string | null
          source: string | null
          type: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string
          id?: string
          receiver_id?: string | null
          sender_id?: string | null
          source?: string | null
          type: string
        }
        Update: {
          amount?: number
          created_at?: string
          id?: string
          receiver_id?: string | null
          sender_id?: string | null
          source?: string | null
          type?: string
        }
        Relationships: []
      }
      upper_student_daily_activity: {
        Row: {
          activity_date: string
          correct_count: number
          last_activity_at: string
          question_count: number
          quiz_count: number
          user_id: string
          xp_earned: number
        }
        ComputedFields: never
        Insert: {
          activity_date: string
          correct_count?: number
          last_activity_at?: string
          question_count?: number
          quiz_count?: number
          user_id: string
          xp_earned?: number
        }
        Update: {
          activity_date?: string
          correct_count?: number
          last_activity_at?: string
          question_count?: number
          quiz_count?: number
          user_id?: string
          xp_earned?: number
        }
        Relationships: [
          {
            foreignKeyName: "upper_student_daily_activity_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      upper_student_topic_progress: {
        Row: {
          accuracy_percentage: number
          correct_answers: number
          last_practiced_at: string
          questions_attempted: number
          subject: string
          topic: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          accuracy_percentage?: number
          correct_answers?: number
          last_practiced_at?: string
          questions_attempted?: number
          subject: string
          topic: string
          user_id: string
        }
        Update: {
          accuracy_percentage?: number
          correct_answers?: number
          last_practiced_at?: string
          questions_attempted?: number
          subject?: string
          topic?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "upper_student_topic_progress_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      user_achievements: {
        Row: {
          achievement_id: string
          completed: boolean | null
          id: string
          progress: number
          unlocked_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          achievement_id: string
          completed?: boolean | null
          id?: string
          progress?: number
          unlocked_at?: string | null
          user_id: string
        }
        Update: {
          achievement_id?: string
          completed?: boolean | null
          id?: string
          progress?: number
          unlocked_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_achievements_achievement_id_fkey"
            columns: ["achievement_id"]
            isOneToOne: false
            referencedRelation: "achievements"
            referencedColumns: ["id"]
          },
        ]
      }
      user_blocks: {
        Row: {
          blocked_id: string
          blocker_id: string
          created_at: string
          id: string
        }
        ComputedFields: never
        Insert: {
          blocked_id: string
          blocker_id: string
          created_at?: string
          id?: string
        }
        Update: {
          blocked_id?: string
          blocker_id?: string
          created_at?: string
          id?: string
        }
        Relationships: []
      }
      user_currency: {
        Row: {
          coins: number
          created_at: string
          daily_exchange_date: string
          daily_exchange_used: number
          daily_transfer_date: string
          daily_transfer_sent: number
          gems: number
          id: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          coins?: number
          created_at?: string
          daily_exchange_date?: string
          daily_exchange_used?: number
          daily_transfer_date?: string
          daily_transfer_sent?: number
          gems?: number
          id?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          coins?: number
          created_at?: string
          daily_exchange_date?: string
          daily_exchange_used?: number
          daily_transfer_date?: string
          daily_transfer_sent?: number
          gems?: number
          id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      user_flashcard_progress: {
        Row: {
          created_at: string
          ease_factor: number
          flashcard_id: string
          id: string
          interval_days: number
          last_reviewed_at: string | null
          next_review_date: string
          repetition_count: number
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          ease_factor?: number
          flashcard_id: string
          id?: string
          interval_days?: number
          last_reviewed_at?: string | null
          next_review_date?: string
          repetition_count?: number
          status?: string
          user_id: string
        }
        Update: {
          created_at?: string
          ease_factor?: number
          flashcard_id?: string
          id?: string
          interval_days?: number
          last_reviewed_at?: string | null
          next_review_date?: string
          repetition_count?: number
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_flashcard_progress_flashcard_id_fkey"
            columns: ["flashcard_id"]
            isOneToOne: false
            referencedRelation: "flashcards"
            referencedColumns: ["id"]
          },
        ]
      }
      user_inventory: {
        Row: {
          equipped: boolean | null
          id: string
          item_id: string
          purchased_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          equipped?: boolean | null
          id?: string
          item_id: string
          purchased_at?: string
          user_id: string
        }
        Update: {
          equipped?: boolean | null
          id?: string
          item_id?: string
          purchased_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_inventory_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "avatar_items"
            referencedColumns: ["id"]
          },
        ]
      }
      user_items: {
        Row: {
          equipped: boolean
          id: string
          item_id: string
          purchased_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          equipped?: boolean
          id?: string
          item_id: string
          purchased_at?: string
          user_id: string
        }
        Update: {
          equipped?: boolean
          id?: string
          item_id?: string
          purchased_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_items_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "store_items"
            referencedColumns: ["id"]
          },
        ]
      }
      user_missions: {
        Row: {
          claimed: boolean | null
          completed: boolean | null
          id: string
          mission_date: string
          mission_id: string
          progress: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          claimed?: boolean | null
          completed?: boolean | null
          id?: string
          mission_date?: string
          mission_id: string
          progress?: number
          user_id: string
        }
        Update: {
          claimed?: boolean | null
          completed?: boolean | null
          id?: string
          mission_date?: string
          mission_id?: string
          progress?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_missions_mission_id_fkey"
            columns: ["mission_id"]
            isOneToOne: false
            referencedRelation: "daily_missions"
            referencedColumns: ["id"]
          },
        ]
      }
      user_onboarding_states: {
        Row: {
          home_completed: boolean
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          home_completed?: boolean
          updated_at?: string
          user_id: string
        }
        Update: {
          home_completed?: boolean
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_onboarding_states_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      user_policy_acceptances: {
        Row: {
          accepted_at: string
          id: string
          policy_key: string
          policy_version: string
          source: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          accepted_at?: string
          id?: string
          policy_key: string
          policy_version: string
          source?: string
          user_id: string
        }
        Update: {
          accepted_at?: string
          id?: string
          policy_key?: string
          policy_version?: string
          source?: string
          user_id?: string
        }
        Relationships: []
      }
      user_presence: {
        Row: {
          id: string
          last_seen: string
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          last_seen?: string
          status?: string
          user_id: string
        }
        Update: {
          id?: string
          last_seen?: string
          status?: string
          user_id?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      user_streaks: {
        Row: {
          created_at: string
          current_streak: number
          id: string
          last_activity_date: string | null
          last_daily_reward_date: string | null
          last_reward_date: string | null
          longest_streak: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          current_streak?: number
          id?: string
          last_activity_date?: string | null
          last_daily_reward_date?: string | null
          last_reward_date?: string | null
          longest_streak?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          current_streak?: number
          id?: string
          last_activity_date?: string | null
          last_daily_reward_date?: string | null
          last_reward_date?: string | null
          longest_streak?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      username_auth_rate_limits: {
        Row: {
          bucket: string
          key_hash: string
          request_count: number
          window_started_at: string
        }
        ComputedFields: never
        Insert: {
          bucket: string
          key_hash: string
          request_count?: number
          window_started_at?: string
        }
        Update: {
          bucket?: string
          key_hash?: string
          request_count?: number
          window_started_at?: string
        }
        Relationships: []
      }
    }
    Views: {
      learn_published_curricula: {
        Row: {
          academic_year_label: string | null
          code: string | null
          grade_levels: number[] | null
          id: string | null
          name: string | null
          published_at: string | null
          region: string | null
          version: number | null
        }
        ComputedFields: never
        Relationships: []
      }
      learn_published_lessons: {
        Row: {
          content: Json | null
          estimated_minutes: number | null
          id: string | null
          learning_objectives: string[] | null
          published_at: string | null
          sequence_number: number | null
          source_reference: string | null
          title: string | null
          topic_id: string | null
          version: number | null
        }
        ComputedFields: never
        Relationships: []
      }
      learn_published_topics: {
        Row: {
          description: string | null
          id: string | null
          published_at: string | null
          sequence_number: number | null
          source_reference: string | null
          title: string | null
          unit_id: string | null
          version: number | null
        }
        ComputedFields: never
        Relationships: []
      }
      learn_published_units: {
        Row: {
          curriculum_id: string | null
          description: string | null
          grade_level: number | null
          id: string | null
          learning_objectives: string[] | null
          published_at: string | null
          sequence_number: number | null
          source_reference: string | null
          source_title: string | null
          source_url: string | null
          source_verification: string | null
          subject: string | null
          title: string | null
          unit_code: string | null
          version: number | null
        }
        ComputedFields: never
        Relationships: []
      }
    }
    Functions: {
      _is_extreme_admin: { Args: Record<PropertyKey, never>; Returns: boolean }
      _is_manager_or_admin: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      _is_network_authority: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      _is_super_admin: { Args: Record<PropertyKey, never>; Returns: boolean }
      _resolve_user_identifier: {
        Args: { p_identifier: string }
        Returns: string
      }
      _school_is_platform_authority_user: {
        Args: { p_user_id: string }
        Returns: boolean
      }
      add_chat_group_member: {
        Args: { p_group_id: string; p_user_id: string }
        Returns: boolean
      }
      add_xp: {
        Args: { _amount: number; _user_id: string }
        Returns: undefined
      }
      admin_adjust_coins:
        | { Args: { _amount: number; _user_id: string }; Returns: undefined }
        | {
            Args: { p_amount: number; p_user_identifier: string }
            Returns: Json
          }
      admin_adjust_coins_with_audit: {
        Args: { p_amount: number; p_reason: string; p_user_identifier: string }
        Returns: Json
      }
      admin_adjust_xp: {
        Args: { _amount: number; _user_id: string }
        Returns: undefined
      }
      admin_end_season: { Args: Record<PropertyKey, never>; Returns: undefined }
      admin_force_start_new_season: {
        Args: { _name: string }
        Returns: undefined
      }
      admin_get_audit_logs: {
        Args: { p_limit?: number }
        Returns: {
          action: string
          actor_id: string
          actor_name: string
          created_at: string
          id: string
          metadata: Json
          target_id: string
          target_type: string
        }[]
      }
      admin_get_current_season_stats: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      admin_get_season_rewards_preview: {
        Args: Record<PropertyKey, never>
        Returns: {
          id: string
          name: string
          xp: number
        }[]
      }
      admin_get_settings: {
        Args: Record<PropertyKey, never>
        Returns: {
          setting_key: string
          setting_value: Json
          updated_at: string
        }[]
      }
      admin_reset_user_progress: {
        Args: { _user_id: string }
        Returns: undefined
      }
      admin_set_setting: {
        Args: { p_key: string; p_value: Json }
        Returns: boolean
      }
      admin_set_user_level: {
        Args: { _level: number; _user_id: string }
        Returns: undefined
      }
      admin_update_student_grade: {
        Args: { p_grade: string; p_user_id: string }
        Returns: boolean
      }
      admin_update_user_xp: {
        Args: { _user_id: string; _xp: number }
        Returns: undefined
      }
      admin_write_audit_log: {
        Args: {
          p_action: string
          p_metadata?: Json
          p_target_id?: string
          p_target_type?: string
        }
        Returns: boolean
      }
      approve_guardian_consent: {
        Args: { p_parent_attestation: boolean; p_request_id: string }
        Returns: undefined
      }
      are_users_blocked: {
        Args: { p_user_a: string; p_user_b: string }
        Returns: boolean
      }
      assign_user_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: undefined
      }
      authorize_division_director_notification: {
        Args: { p_kind: string; p_source_id: string }
        Returns: {
          notification_body: string
          notification_data: Json
          notification_kind: string
          notification_title: string
          recipient_id: string
        }[]
      }
      authorize_staff_push_notification: {
        Args: { p_kind: string; p_source_id: string }
        Returns: {
          notification_body: string
          notification_data: Json
          notification_kind: string
          notification_title: string
          recipient_id: string
        }[]
      }
      calculate_rank: { Args: { _xp: number }; Returns: string }
      can_teacher_view_quiz_result: {
        Args: { p_quiz_id: string; p_student_id: string }
        Returns: boolean
      }
      can_view_lobby_author: { Args: { p_author_id: string }; Returns: boolean }
      check_achievements: { Args: { _user_id: string }; Returns: undefined }
      claim_daily_mission: { Args: { p_mission_id: string }; Returns: Json }
      claim_early_achievement: {
        Args: { p_achievement_key: string }
        Returns: Json
      }
      claim_quiz_reward: { Args: { p_submission_id: string }; Returns: Json }
      cleanup_expired_multiplayer_rooms: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      complete_early_activity: {
        Args: {
          p_activity_id: string
          p_attempt_id: string
          p_completed?: boolean
          p_correct: boolean
          p_skill: string
        }
        Returns: Json
      }
      complete_study_session:
        | { Args: { _session_id: string }; Returns: undefined }
        | {
            Args: {
              p_duration_override?: number
              p_mark_task_complete?: boolean
              p_session_id: string
              p_task_id?: string
            }
            Returns: Json
          }
      consume_configured_ai_request: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      consume_edge_rate_limit: {
        Args: { p_bucket: string; p_limit?: number; p_window_seconds?: number }
        Returns: boolean
      }
      consume_external_deletion_rate_limit: {
        Args: {
          p_bucket: string
          p_key_hash: string
          p_max_attempts: number
          p_window_seconds: number
        }
        Returns: boolean
      }
      consume_username_auth_rate_limit: {
        Args: { p_bucket: string; p_key_hash: string }
        Returns: boolean
      }
      create_chat_group: {
        Args: { p_description?: string; p_group_type?: string; p_name: string }
        Returns: {
          avatar_url: string | null
          created_at: string
          created_by: string
          description: string | null
          group_type: string
          id: string
          name: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "chat_groups"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      create_guardian_consent_request: {
        Args: { p_guardian_email: string }
        Returns: string
      }
      create_multiplayer_invite: {
        Args: { _receiver_id: string; _room_id: string }
        Returns: string
      }
      create_study_call_invite: {
        Args: { _friend_id: string }
        Returns: string
      }
      create_study_competition: {
        Args: { p_name: string }
        Returns: {
          created_at: string
          created_by: string
          end_time: string | null
          id: string
          name: string
          start_time: string
          status: string
        }
        SetofOptions: {
          from: "*"
          to: "study_competitions"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      create_teacher_assignment: {
        Args: { p_class_id: string; p_due_date?: string; p_quiz_id: string }
        Returns: string
      }
      delete_my_account: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      disable_notification_device: {
        Args: { p_token: string }
        Returns: undefined
      }
      end_study_call_room: { Args: { p_room_id: string }; Returns: boolean }
      equip_store_item: { Args: { p_item_id: string }; Returns: Json }
      expire_study_call_invites: {
        Args: { p_room_id: string }
        Returns: boolean
      }
      expire_study_competitions: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      extreme_admin_adjust_economy: {
        Args: {
          p_coin_delta?: number
          p_reset_progress?: boolean
          p_user_id: string
          p_xp_delta?: number
        }
        Returns: boolean
      }
      extreme_admin_bootstrap_self: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      extreme_admin_create_external_deletion_request: {
        Args: { p_email: string; p_note?: string; p_username?: string }
        Returns: string
      }
      extreme_admin_create_maintenance_window: {
        Args: {
          p_affected_services: string[]
          p_description: string
          p_ends_at: string
          p_starts_at: string
          p_title: string
        }
        Returns: string
      }
      extreme_admin_create_platform_incident: {
        Args: {
          p_affected_service?: string
          p_description: string
          p_severity: string
          p_title: string
        }
        Returns: string
      }
      extreme_admin_delete_book: {
        Args: { p_book_id: string; p_reason?: string }
        Returns: boolean
      }
      extreme_admin_delete_library_book: {
        Args: { p_book_id: string }
        Returns: boolean
      }
      extreme_admin_delete_message: {
        Args: { p_message_id: string }
        Returns: boolean
      }
      extreme_admin_delete_post: {
        Args: { p_post_id: string; p_reason?: string }
        Returns: boolean
      }
      extreme_admin_delete_social_post: {
        Args: { p_post_id: string }
        Returns: boolean
      }
      extreme_admin_delete_user: {
        Args: { p_reason?: string; p_user_id: string }
        Returns: boolean
      }
      extreme_admin_finance_overview: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      extreme_admin_get_audit_logs: {
        Args: { p_limit?: number }
        Returns: {
          action: string
          actor_id: string
          actor_name: string
          created_at: string
          id: string
          metadata: Json
          target_id: string
          target_type: string
        }[]
      }
      extreme_admin_get_business_intelligence: {
        Args: { p_days?: number; p_school_id?: string }
        Returns: Json
      }
      extreme_admin_get_chat_archive: {
        Args: { p_limit?: number; p_offset?: number; p_search?: string }
        Returns: {
          channel: string
          content: string
          created_at: string
          id: string
          metadata: Json
          receiver_id: string
          receiver_name: string
          sender_id: string
          sender_name: string
        }[]
      }
      extreme_admin_get_dashboard: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      extreme_admin_get_executive_metrics: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      extreme_admin_get_platform_health: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      extreme_admin_get_security: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      extreme_admin_get_settings: {
        Args: Record<PropertyKey, never>
        Returns: {
          setting_key: string
          setting_value: Json
        }[]
      }
      extreme_admin_get_system_overview: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      extreme_admin_list_account_deletion_requests: {
        Args: { p_limit?: number; p_status?: string }
        Returns: {
          id: string
          requested_at: string
          requested_email: string
          requested_username: string
          requester_note: string
          resolution_note: string
          reviewed_at: string
          reviewed_by: string
          source: string
          status: string
          user_id: string
        }[]
      }
      extreme_admin_list_books: {
        Args: { p_limit?: number; p_offset?: number; p_search?: string }
        Returns: {
          author: string
          created_at: string
          grade_level: number
          id: string
          status: string
          subject: string
          title: string
          type: string
          updated_at: string
          uploader_id: string
          uploader_name: string
        }[]
      }
      extreme_admin_list_posts: {
        Args: { p_limit?: number; p_offset?: number; p_search?: string }
        Returns: {
          author_id: string
          author_name: string
          content: string
          created_at: string
          id: string
          image_url: string
          post_type: string
        }[]
      }
      extreme_admin_list_reports: {
        Args: { p_limit?: number; p_offset?: number; p_status?: string }
        Returns: {
          created_at: string
          description: string
          id: string
          reason: string
          reported_id: string
          reported_name: string
          reported_type: string
          reporter_id: string
          reporter_name: string
          reviewed_at: string
          reviewed_by: string
          status: string
        }[]
      }
      extreme_admin_list_schools: {
        Args: Record<PropertyKey, never>
        Returns: {
          admins: number
          created_at: string
          created_by: string
          finance_staff: number
          id: string
          managers: number
          name: string
          parents: number
          school_code: string
          status: string
          students: number
          teachers: number
        }[]
      }
      extreme_admin_list_support_requests: {
        Args: { p_limit?: number; p_offset?: number; p_status?: string }
        Returns: {
          author_id: string
          author_name: string
          content: string
          created_at: string
          id: string
          status: string
          updated_at: string
        }[]
      }
      extreme_admin_list_users: {
        Args: {
          p_limit?: number
          p_offset?: number
          p_role?: Database["public"]["Enums"]["app_role"]
          p_search?: string
        }
        Returns: {
          account_status: string
          coins: number
          created_at: string
          grade: string
          id: string
          level: number
          name: string
          role: Database["public"]["Enums"]["app_role"]
          username: string
          xp: number
        }[]
      }
      extreme_admin_preflight_account_deletion: {
        Args: { p_request_id: string }
        Returns: Json
      }
      extreme_admin_record_platform_health_snapshot: {
        Args: { p_checks: Json }
        Returns: number
      }
      extreme_admin_resolve_report: {
        Args: { p_reason?: string; p_report_id: string; p_status: string }
        Returns: boolean
      }
      extreme_admin_set_account_status: {
        Args: { p_reason?: string; p_status: string; p_user_id: string }
        Returns: boolean
      }
      extreme_admin_set_report_status: {
        Args: { p_reason?: string; p_report_id: string; p_status: string }
        Returns: boolean
      }
      extreme_admin_set_role: {
        Args: {
          p_reason?: string
          p_role: Database["public"]["Enums"]["app_role"]
          p_user_id: string
        }
        Returns: boolean
      }
      extreme_admin_set_school_status: {
        Args: { p_reason?: string; p_school_id: string; p_status: string }
        Returns: boolean
      }
      extreme_admin_set_setting: {
        Args: { p_key: string; p_value: boolean }
        Returns: boolean
      }
      extreme_admin_set_super_admin: {
        Args: { p_enabled: boolean; p_reason?: string; p_user_id: string }
        Returns: boolean
      }
      extreme_admin_set_support_request_status: {
        Args: { p_post_id: string; p_reason: string; p_status: string }
        Returns: boolean
      }
      extreme_admin_set_user_status: {
        Args: { p_reason?: string; p_status: string; p_user_id: string }
        Returns: boolean
      }
      extreme_admin_update_account_deletion_request: {
        Args: { p_note?: string; p_request_id: string; p_status: string }
        Returns: {
          id: string
          previous_account_status: string | null
          requested_at: string
          requested_email: string
          requested_username: string | null
          requester_note: string | null
          resolution_note: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          source: string
          status: string
          suspension_applied_by_request: boolean
          user_id: string | null
        }
        SetofOptions: {
          from: "*"
          to: "account_deletion_requests"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      extreme_admin_update_maintenance_window: {
        Args: { p_reason: string; p_status: string; p_window_id: string }
        Returns: boolean
      }
      extreme_admin_update_platform_incident: {
        Args: { p_incident_id: string; p_reason: string; p_status: string }
        Returns: boolean
      }
      extreme_admin_update_user_role: {
        Args: {
          p_role: Database["public"]["Enums"]["app_role"]
          p_user_id: string
        }
        Returns: boolean
      }
      finalize_match: { Args: { _room_id: string }; Returns: undefined }
      finance_log_audit: {
        Args: {
          p_action: string
          p_details?: Json
          p_entity_id?: string
          p_entity_type: string
        }
        Returns: boolean
      }
      finance_record_payment:
        | {
            Args: {
              p_account_id: string
              p_amount: number
              p_invoice_id: string
              p_method: string
              p_notes?: string
              p_reference?: string
            }
            Returns: {
              account_id: string | null
              amount: number
              created_at: string
              id: string
              invoice_id: string
              method: string
              notes: string | null
              paid_at: string
              received_by: string
              reference: string | null
            }
            SetofOptions: {
              from: "*"
              to: "finance_payments"
              isOneToOne: true
              isSetofReturn: false
            }
          }
        | {
            Args: {
              p_amount: number
              p_invoice_id: string
              p_method: string
              p_notes?: string
              p_reference?: string
            }
            Returns: {
              account_id: string | null
              amount: number
              created_at: string
              id: string
              invoice_id: string
              method: string
              notes: string | null
              paid_at: string
              received_by: string
              reference: string | null
            }
            SetofOptions: {
              from: "*"
              to: "finance_payments"
              isOneToOne: true
              isSetofReturn: false
            }
          }
      finance_record_transaction: {
        Args: {
          p_account_id: string
          p_amount: number
          p_category_id: string
          p_currency: string
          p_description: string
          p_direction: string
          p_occurred_at?: string
        }
        Returns: {
          account_id: string
          amount: number
          category_id: string | null
          created_at: string
          created_by: string
          currency: string
          description: string
          direction: string
          id: string
          occurred_at: string
          reference_id: string | null
          reference_type: string | null
          status: string
        }
        SetofOptions: {
          from: "*"
          to: "finance_transactions"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      finance_reverse_transaction: {
        Args: { p_reason: string; p_transaction_id: string }
        Returns: {
          account_id: string
          amount: number
          category_id: string | null
          created_at: string
          created_by: string
          currency: string
          description: string
          direction: string
          id: string
          occurred_at: string
          reference_id: string | null
          reference_type: string | null
          status: string
        }
        SetofOptions: {
          from: "*"
          to: "finance_transactions"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      finance_staff: { Args: Record<PropertyKey, never>; Returns: boolean }
      finance_sync_overdue_invoices: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      finance_transfer: {
        Args: {
          p_amount: number
          p_description: string
          p_from_account_id: string
          p_occurred_at?: string
          p_to_account_id: string
        }
        Returns: Json
      }
      find_student_by_username: {
        Args: { _username: string }
        Returns: {
          avatar: string
          id: string
          level: number
          name: string
          username: string
          xp: number
        }[]
      }
      get_class_students: {
        Args: { _class_id: string }
        Returns: {
          name: string
          student_id: string
          username: string
        }[]
      }
      get_daily_challenge_question: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      get_dashboard_data: { Args: { _user_id: string }; Returns: Json }
      get_early_leaderboard: {
        Args: { p_category?: string; p_period?: string; p_scope?: string }
        Returns: {
          avatar: string
          level: number
          score: number
          username: string
        }[]
      }
      get_early_profile_summary: { Args: { p_user_id?: string }; Returns: Json }
      get_email_by_username: { Args: { _username: string }; Returns: string }
      get_exam_submission_review: {
        Args: { p_submission_id: string }
        Returns: Json
      }
      get_finance_oversight_summary: {
        Args: Record<PropertyKey, never>
        Returns: {
          open_invoices: number
          outstanding_amount: number
          overdue_invoices: number
          payments_last_30_days: number
        }[]
      }
      get_friend_profiles: {
        Args: { _user_ids: string[] }
        Returns: {
          avatar: string
          id: string
          level: number
          name: string
          username: string
          xp: number
        }[]
      }
      get_guardian_consent_request: {
        Args: { p_request_id: string }
        Returns: {
          child_age: number
          child_grade: string
          child_name: string
          child_username: string
          request_id: string
          requested_at: string
        }[]
      }
      get_my_group_unread_counts: {
        Args: Record<PropertyKey, never>
        Returns: {
          group_id: string
          unread_count: number
        }[]
      }
      get_my_study_period_summary: {
        Args: { p_end_at: string; p_start_at: string }
        Returns: {
          focus_sessions: number
          name: string
          rank: number
          total_minutes: number
          updated_at: string
          user_id: string
        }[]
      }
      get_parent_portal_overview: {
        Args: Record<PropertyKey, never>
        Returns: {
          average_recent_score: number
          grade: string
          open_invoices: number
          outstanding_amount: number
          overdue_invoices: number
          pending_assignments: number
          recent_quizzes: number
          student_id: string
          student_name: string
        }[]
      }
      get_public_leaderboard: {
        Args: { _limit?: number }
        Returns: {
          avatar: string
          id: string
          level: number
          name: string
          username: string
          xp: number
        }[]
      }
      get_public_student_profiles: {
        Args: { p_user_ids: string[] }
        Returns: {
          avatar: string
          id: string
          level: number
          name: string
          username: string
          xp: number
        }[]
      }
      get_question_authoring_bank: {
        Args: { p_quiz_ids?: string[] }
        Returns: {
          correct_answer: string
          created_at: string
          difficulty: string
          explanation: string
          grade: string
          id: string
          option_a: string
          option_b: string
          option_c: string
          option_d: string
          options: Json
          order_index: number
          points: number
          question_text: string
          question_type: string
          quiz_id: string
          subject: string
          topic: string
        }[]
      }
      get_student_leaderboard: {
        Args: Record<PropertyKey, never>
        Returns: {
          accuracy: number
          active_title: string
          avatar: string
          avatar_config: Json
          badges: string[]
          coins: number
          contributions: number
          grade: number
          id: string
          level: number
          losses: number
          matches_played: number
          monthly_score: number
          name: string
          rank: string
          season_xp: number
          streak: number
          total_xp: number
          username: string
          weekly_score: number
          wins: number
          xp: number
        }[]
      }
      get_student_question_bank: {
        Args: { p_quiz_ids: string[] }
        Returns: {
          created_at: string
          explanation: string
          id: string
          option_a: string
          option_b: string
          option_c: string
          option_d: string
          options: Json
          order_index: number
          points: number
          question_text: string
          question_type: string
          quiz_id: string
          topic: string
        }[]
      }
      get_study_mode_stats: { Args: { p_timezone?: string }; Returns: Json }
      get_study_period_leaderboard: {
        Args: { p_end_at: string; p_limit?: number; p_start_at: string }
        Returns: {
          focus_sessions: number
          name: string
          total_minutes: number
          updated_at: string
          user_id: string
        }[]
      }
      get_user_role: {
        Args: { _user_id: string }
        Returns: Database["public"]["Enums"]["app_role"]
      }
      get_user_stats: {
        Args: { _user_id: string }
        Returns: {
          coins: number
          current_streak: number
          gems: number
          level: number
          xp: number
        }[]
      }
      has_accepted_policy: {
        Args: { p_policy_key: string; p_policy_version: string }
        Returns: boolean
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      heartbeat_study_presence: {
        Args: { p_session_id: string }
        Returns: undefined
      }
      initialize_user_currency: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      is_active_school_member: {
        Args: { p_roles?: string[]; p_school_id: string }
        Returns: boolean
      }
      is_blocked_with: { Args: { p_other_user_id: string }; Returns: boolean }
      is_chat_group_creator: { Args: { p_group_id: string }; Returns: boolean }
      is_chat_group_member: { Args: { p_group_id: string }; Returns: boolean }
      is_current_user_feature_enabled: {
        Args: { p_feature: string }
        Returns: boolean
      }
      is_multiplayer_public_room: {
        Args: { p_room_id: string }
        Returns: boolean
      }
      is_multiplayer_room_member: {
        Args: { p_room_id: string }
        Returns: boolean
      }
      is_profile_public: { Args: { p_user_id: string }; Returns: boolean }
      is_school_manager: { Args: { p_school_id: string }; Returns: boolean }
      is_school_manager_or_admin: {
        Args: { p_school_id: string }
        Returns: boolean
      }
      is_student_in_class: {
        Args: { _class_id: string; _student_id: string }
        Returns: boolean
      }
      is_teacher_of_class: {
        Args: { _class_id: string; _teacher_id: string }
        Returns: boolean
      }
      is_teacher_of_student: {
        Args: { _student_id: string; _teacher_id: string }
        Returns: boolean
      }
      is_user_feature_enabled: {
        Args: { p_feature: string; p_user_id: string }
        Returns: boolean
      }
      join_chat_group: { Args: { p_group_id: string }; Returns: boolean }
      join_study_competition: {
        Args: { p_competition_id: string }
        Returns: boolean
      }
      learn_assert_student_lesson_access: {
        Args: { p_lesson_id: string }
        Returns: string
      }
      learn_save_lesson_progress: {
        Args: {
          p_completed?: boolean
          p_current_block: number
          p_lesson_id: string
          p_lesson_version: number
        }
        Returns: Json
      }
      learn_submit_lesson_answer: {
        Args: {
          p_block_index: number
          p_lesson_id: string
          p_selected_option: string
        }
        Returns: Json
      }
      leave_chat_group: { Args: { p_group_id: string }; Returns: boolean }
      list_guardian_children: {
        Args: Record<PropertyKey, never>
        Returns: {
          calls_enabled: boolean
          child_age: number
          child_grade: string
          child_id: string
          child_name: string
          child_username: string
          direct_messages_enabled: boolean
          friend_requests_enabled: boolean
          multiplayer_enabled: boolean
          profile_public: boolean
          social_enabled: boolean
        }[]
      }
      manager_get_dashboard: { Args: Record<PropertyKey, never>; Returns: Json }
      manager_list_users: {
        Args: {
          p_limit?: number
          p_offset?: number
          p_role?: Database["public"]["Enums"]["app_role"]
          p_search?: string
        }
        Returns: {
          account_status: string
          created_at: string
          grade: string
          id: string
          level: number
          name: string
          role: Database["public"]["Enums"]["app_role"]
          username: string
          xp: number
        }[]
      }
      manager_set_student_status: {
        Args: { p_reason?: string; p_status: string; p_user_id: string }
        Returns: boolean
      }
      mark_direct_message_read: {
        Args: { p_message_id: string }
        Returns: boolean
      }
      moderate_user_report: {
        Args: { p_action: string; p_reason?: string; p_report_id: string }
        Returns: {
          created_at: string
          description: string | null
          id: string
          reason: string
          reported_id: string
          reported_type: string
          reporter_id: string
          reviewed_at: string | null
          reviewed_by: string | null
          status: string
        }
        SetofOptions: {
          from: "*"
          to: "reports"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      moderation_get_report_context: {
        Args: { p_report_ids: string[] }
        Returns: {
          report_id: string
          reported_content: string
        }[]
      }
      multiplayer_advance_player: { Args: { p_room_id: string }; Returns: Json }
      multiplayer_assert_room_member: {
        Args: { p_room_id: string }
        Returns: boolean
      }
      multiplayer_create_room: {
        Args: {
          p_difficulty: string
          p_max_players: number
          p_name: string
          p_password?: string
          p_question_count: number
          p_subject: string
        }
        Returns: {
          created_at: string
          current_question: number | null
          difficulty: string | null
          finished_at: string | null
          game_mode: string | null
          has_password: boolean
          host_id: string
          id: string
          max_players: number
          name: string
          question_count: number | null
          started_at: string | null
          status: string
          subject: string | null
        }
        SetofOptions: {
          from: "*"
          to: "multiplayer_rooms"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      multiplayer_ensure_membership: {
        Args: { p_room_id: string }
        Returns: boolean
      }
      multiplayer_finish_game: { Args: { p_room_id: string }; Returns: boolean }
      multiplayer_get_current_question: {
        Args: { p_room_id: string }
        Returns: Json
      }
      multiplayer_join_room: {
        Args: { p_password?: string; p_room_id: string }
        Returns: boolean
      }
      multiplayer_join_room_by_code: {
        Args: { p_password?: string; p_room_code: string }
        Returns: string
      }
      multiplayer_kick_player: {
        Args: { p_player_id: string; p_room_id: string }
        Returns: boolean
      }
      multiplayer_leave_room: { Args: { p_room_id: string }; Returns: boolean }
      multiplayer_next_question: { Args: { p_room_id: string }; Returns: Json }
      multiplayer_question_payload: {
        Args: { p_order_index: number; p_room_id: string }
        Returns: Json
      }
      multiplayer_ranked_leaderboard: {
        Args: { p_limit?: number }
        Returns: {
          matches_played: number
          player_name: string
          podiums: number
          rank_position: number
          total_points: number
          user_id: string
          wins: number
        }[]
      }
      multiplayer_send_room_message: {
        Args: { p_content: string; p_room_id: string }
        Returns: {
          content: string
          created_at: string
          id: string
          room_id: string
          user_id: string
        }
        SetofOptions: {
          from: "*"
          to: "room_chat_messages"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      multiplayer_set_countdown: {
        Args: { p_room_id: string }
        Returns: string
      }
      multiplayer_start_game: { Args: { p_room_id: string }; Returns: Json }
      multiplayer_submit_answer: {
        Args: {
          p_answer: string
          p_question_id: string
          p_room_id: string
          p_time_used: number
        }
        Returns: Json
      }
      multiplayer_toggle_ready: {
        Args: { p_room_id: string }
        Returns: boolean
      }
      multiplayer_update_room:
        | {
            Args: {
              p_difficulty: string
              p_game_mode: string
              p_question_count: number
              p_room_id: string
              p_subject: string
            }
            Returns: boolean
          }
        | {
            Args: {
              p_difficulty: string
              p_game_mode: string
              p_max_players: number
              p_question_count: number
              p_room_id: string
              p_subject: string
            }
            Returns: boolean
          }
      pause_study_session: {
        Args: { p_session_id: string }
        Returns: {
          competition_id: string | null
          created_at: string
          duration: number | null
          end_time: string | null
          id: string
          mode: string | null
          paused_at: string | null
          paused_seconds: number
          planned_duration: number | null
          start_time: string
          status: string
          user_id: string
        }
        SetofOptions: {
          from: "*"
          to: "study_sessions"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      platform_assign_role: {
        Args: {
          p_role: Database["public"]["Enums"]["app_role"]
          p_user_id: string
        }
        Returns: boolean
      }
      purchase_early_item: { Args: { p_item_id: string }; Returns: Json }
      purchase_store_item: {
        Args: { p_auto_equip?: boolean; p_item_id: string }
        Returns: Json
      }
      reject_guardian_consent: {
        Args: { p_request_id: string }
        Returns: undefined
      }
      remove_friend: { Args: { p_friendship_id: string }; Returns: boolean }
      request_my_account_deletion: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      respond_friend_request: {
        Args: { p_accept: boolean; p_request_id: string }
        Returns: {
          created_at: string
          friend_id: string
          id: string
          status: string
          updated_at: string
          user_id: string
        }
        SetofOptions: {
          from: "*"
          to: "friends"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      respond_multiplayer_invite: {
        Args: { _accept: boolean; _invite_id: string }
        Returns: Json
      }
      resume_study_session: {
        Args: { p_session_id: string }
        Returns: {
          competition_id: string | null
          created_at: string
          duration: number | null
          end_time: string | null
          id: string
          mode: string | null
          paused_at: string | null
          paused_seconds: number
          planned_duration: number | null
          start_time: string
          status: string
          user_id: string
        }
        SetofOptions: {
          from: "*"
          to: "study_sessions"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      revoke_guardian_consent: {
        Args: { p_child_id: string }
        Returns: undefined
      }
      school_academic_director_app_analytics: {
        Args: { p_school_id: string }
        Returns: {
          books_completed: number
          books_opened: number
          completed_study_plans: number
          completed_study_sessions: number
          completed_study_tasks: number
          early_activities: number
          flashcard_repetitions: number
          flashcards_reviewed: number
          flashcards_tracked: number
          grade_label: string
          last_app_activity: string
          learning_dna_last_analyzed_at: string
          level: number
          membership_id: string
          multiplayer_accuracy: number
          multiplayer_matches: number
          multiplayer_wins: number
          quiz_accuracy: number
          quiz_attempts: number
          quiz_correct: number
          rank: string
          reading_minutes: number
          revision_items: number
          revision_reviews: number
          school_username: string
          section_id: string
          student_name: string
          study_competitions: number
          study_minutes: number
          study_mode_calls: number
          study_plans: number
          study_sessions: number
          study_tasks: number
          tournament_entries: number
          user_id: string
          videos_completed: number
          videos_watched: number
          xp: number
        }[]
      }
      school_academic_director_curriculum_coverage: {
        Args: { p_school_id: string }
        Returns: {
          academic_year_id: string
          academic_year_name: string
          division_scope: string
          expected_end: string
          expected_start: string
          grade_label: string
          progress_status: string
          progress_updated_at: string
          section_id: string
          section_name: string
          sequence_number: number
          source_verification: string
          subject_name: string
          teacher_name: string
          unit_code: string
          unit_id: string
          unit_title: string
        }[]
      }
      school_academic_director_event_audit: {
        Args: { p_event_id: string; p_school_id: string }
        Returns: {
          actor_name: string
          created_at: string
          event_type: string
          new_status: string
          previous_status: string
        }[]
      }
      school_academic_director_interventions: {
        Args: { p_school_id: string }
        Returns: {
          academic_year_id: string
          academic_year_name: string
          action_plan: string
          category: string
          concern: string
          created_at: string
          grade_label: string
          intervention_id: string
          outcome: string
          resolved_at: string
          school_username: string
          section_id: string
          section_name: string
          status: string
          student_membership_id: string
          student_name: string
          subject_name: string
          target_date: string
          updated_at: string
        }[]
      }
      school_academic_director_list_events: {
        Args: { p_school_id: string }
        Returns: {
          academic_year_id: string
          academic_year_name: string
          created_at: string
          description: string
          division_scopes: string[]
          ends_at: string
          event_type: string
          grade_labels: string[]
          id: string
          question_count: number
          registration_closes_at: string
          registration_opens_at: string
          rules: string
          starts_at: string
          status: string
          subject_name: string
          title: string
          updated_at: string
        }[]
      }
      school_academic_director_question_bank: {
        Args: { p_school_id: string }
        Returns: {
          created_at: string
          difficulty_counts: Json
          grade_label: string
          question_count: number
          question_type_counts: Json
          quiz_id: string
          review_status: string
          section_id: string
          subject_name: string
          teacher_name: string
          title: string
        }[]
      }
      school_academic_director_save_event: {
        Args: {
          p_academic_year_id: string
          p_description: string
          p_division_scopes: string[]
          p_ends_at: string
          p_event_id: string
          p_event_type: string
          p_grade_labels: string[]
          p_question_count: number
          p_registration_closes_at: string
          p_registration_opens_at: string
          p_rules: string
          p_school_id: string
          p_starts_at: string
          p_status: string
          p_subject_name: string
          p_title: string
        }
        Returns: string
      }
      school_academic_director_save_intervention: {
        Args: {
          p_academic_year_id: string
          p_action_plan: string
          p_category: string
          p_concern: string
          p_intervention_id?: string
          p_outcome?: string
          p_school_id: string
          p_section_id: string
          p_status: string
          p_student_membership_id: string
          p_subject_name: string
          p_target_date: string
        }
        Returns: string
      }
      school_academic_director_teacher_performance: {
        Args: { p_school_id: string; p_term_id?: string }
        Returns: {
          assessments_approved: number
          assessments_created: number
          assessments_pending: number
          assessments_rejected: number
          assigned_section_count: number
          assigned_sections: string[]
          assigned_subject_count: number
          assignment_count: number
          last_assessment_at: string
          last_mark_at: string
          marks_approved: number
          marks_entered: number
          marks_pending: number
          marks_rejected: number
          published_average_score: number
          published_result_count: number
          school_username: string
          subjects: string[]
          teacher_membership_id: string
          teacher_name: string
        }[]
      }
      school_appoint_leader: {
        Args: {
          p_division_scope?: string
          p_end_date?: string
          p_permissions?: string[]
          p_position: string
          p_start_date?: string
          p_target_membership_id: string
          p_team_name?: string
        }
        Returns: string
      }
      school_assign_leadership_team_member: {
        Args: {
          p_appointment_id: string
          p_assign: boolean
          p_target_membership_id: string
        }
        Returns: boolean
      }
      school_attach_account: {
        Args: {
          p_actor_id: string
          p_age_at_enrollment?: number
          p_grade_label?: string
          p_parent_membership_ids?: string[]
          p_school_id: string
          p_school_role: string
          p_school_username: string
          p_section_id?: string
          p_student_membership_ids?: string[]
          p_student_number?: number
          p_teacher_assignments?: Json
          p_user_id: string
        }
        Returns: string
      }
      school_attach_division_staff_account: {
        Args: {
          p_actor_id: string
          p_assignment_kind: string
          p_position: string
          p_school_id: string
          p_school_username: string
          p_section_id: string
          p_subject_name: string
          p_team_leader_appointment_id?: string
          p_team_name?: string
          p_user_id: string
        }
        Returns: string
      }
      school_attach_existing_teacher_account: {
        Args: { p_actor_id: string; p_school_id: string; p_user_id: string }
        Returns: string
      }
      school_attach_leadership_account: {
        Args: {
          p_actor_id: string
          p_division_scope?: string
          p_position: string
          p_school_id: string
          p_school_username: string
          p_user_id: string
        }
        Returns: string
      }
      school_calculate_term_results: {
        Args: { p_term_id: string }
        Returns: number
      }
      school_can_access_conversation: {
        Args: { p_conversation_id: string }
        Returns: boolean
      }
      school_can_enter_mark: {
        Args: { p_assessment_id: string; p_student_membership_id: string }
        Returns: boolean
      }
      school_can_manage_announcement: {
        Args: { p_announcement_id: string }
        Returns: boolean
      }
      school_can_manage_assessment: {
        Args: { p_assessment_id: string }
        Returns: boolean
      }
      school_can_manage_library_book: {
        Args: { p_book_id: string }
        Returns: boolean
      }
      school_can_manage_school_quiz: {
        Args: { p_quiz_id: string }
        Returns: boolean
      }
      school_can_mark_parent_notification_read: {
        Args: { p_notification_id: string }
        Returns: boolean
      }
      school_can_record_attendance: {
        Args: { p_session_id: string; p_student_membership_id: string }
        Returns: boolean
      }
      school_can_review_behavior_report: {
        Args: { p_report_id: string }
        Returns: boolean
      }
      school_can_send_message: {
        Args: { p_conversation_id: string }
        Returns: boolean
      }
      school_can_submit_behavior_report: {
        Args: { p_student_membership_id: string }
        Returns: boolean
      }
      school_can_teach_subject: {
        Args: {
          p_school_id: string
          p_section_id: string
          p_subject_name: string
        }
        Returns: boolean
      }
      school_can_view_announcement: {
        Args: { p_announcement_id: string }
        Returns: boolean
      }
      school_can_view_assessment: {
        Args: { p_assessment_id: string }
        Returns: boolean
      }
      school_can_view_assignment_recommendation: {
        Args: { p_recommendation_id: string }
        Returns: boolean
      }
      school_can_view_attendance_record: {
        Args: { p_record_id: string }
        Returns: boolean
      }
      school_can_view_behavior_report: {
        Args: { p_report_id: string }
        Returns: boolean
      }
      school_can_view_content_review_event: {
        Args: { p_event_id: string }
        Returns: boolean
      }
      school_can_view_disciplinary_recommendation: {
        Args: { p_recommendation_id: string }
        Returns: boolean
      }
      school_can_view_division_grade_mapping: {
        Args: { p_school_id: string }
        Returns: boolean
      }
      school_can_view_finance_followup: {
        Args: { p_followup_id: string }
        Returns: boolean
      }
      school_can_view_homework: {
        Args: { p_homework_id: string }
        Returns: boolean
      }
      school_can_view_invoice: {
        Args: { p_invoice_id: string }
        Returns: boolean
      }
      school_can_view_leadership_action_event: {
        Args: { p_event_id: string }
        Returns: boolean
      }
      school_can_view_leadership_appointment: {
        Args: { p_appointment_id: string }
        Returns: boolean
      }
      school_can_view_leadership_audit: {
        Args: { p_school_id: string }
        Returns: boolean
      }
      school_can_view_leadership_team_member: {
        Args: { p_assignment_id: string }
        Returns: boolean
      }
      school_can_view_library_book: {
        Args: { p_book_id: string }
        Returns: boolean
      }
      school_can_view_mark: { Args: { p_mark_id: string }; Returns: boolean }
      school_can_view_membership: {
        Args: { p_membership_id: string }
        Returns: boolean
      }
      school_can_view_parent_link: {
        Args: { p_link_id: string }
        Returns: boolean
      }
      school_can_view_parent_notification: {
        Args: { p_notification_id: string }
        Returns: boolean
      }
      school_can_view_payment: {
        Args: { p_payment_id: string }
        Returns: boolean
      }
      school_can_view_profile: {
        Args: { p_profile_id: string }
        Returns: boolean
      }
      school_can_view_record_event: {
        Args: { p_event_id: string }
        Returns: boolean
      }
      school_can_view_school: {
        Args: { p_school_id: string }
        Returns: boolean
      }
      school_can_view_school_finance: {
        Args: { p_school_id: string }
        Returns: boolean
      }
      school_can_view_school_quiz: {
        Args: { p_quiz_id: string }
        Returns: boolean
      }
      school_can_view_scoped_leadership_membership: {
        Args: { p_membership_id: string }
        Returns: boolean
      }
      school_can_view_section: {
        Args: { p_section_id: string }
        Returns: boolean
      }
      school_can_view_staff_change_request: {
        Args: { p_request_id: string }
        Returns: boolean
      }
      school_can_view_staff_conduct_report: {
        Args: { p_report_id: string }
        Returns: boolean
      }
      school_can_view_staff_evaluation: {
        Args: { p_evaluation_id: string }
        Returns: boolean
      }
      school_can_view_staff_task: {
        Args: { p_task_id: string }
        Returns: boolean
      }
      school_can_view_teacher_assignment: {
        Args: { p_assignment_id: string }
        Returns: boolean
      }
      school_can_view_term_result: {
        Args: { p_result_id: string }
        Returns: boolean
      }
      school_convert_legacy_admin_to_hr_director: {
        Args: { p_reason: string; p_target_membership_id: string }
        Returns: string
      }
      school_create_conversation: {
        Args: {
          p_conversation_type: string
          p_participant_membership_ids?: string[]
          p_school_id: string
          p_section_id?: string
          p_student_membership_id?: string
          p_subject_name?: string
        }
        Returns: string
      }
      school_deactivate_student_membership: {
        Args: { p_membership_id: string; p_reason?: string; p_status: string }
        Returns: boolean
      }
      school_division_director_create_notification: {
        Args: {
          p_audience: string
          p_body: string
          p_filters?: Json
          p_school_id: string
          p_selected_student_membership_ids?: string[]
          p_title: string
        }
        Returns: string
      }
      school_division_director_create_sections: {
        Args: {
          p_academic_year_id: string
          p_grade_label: string
          p_school_id: string
          p_section_names: string[]
        }
        Returns: number
      }
      school_division_director_preview_notification: {
        Args: {
          p_audience: string
          p_filters?: Json
          p_school_id: string
          p_selected_student_membership_ids?: string[]
        }
        Returns: number
      }
      school_division_director_update_student_placement: {
        Args: {
          p_membership_id: string
          p_reason?: string
          p_section_id: string
        }
        Returns: boolean
      }
      school_division_director_update_student_status: {
        Args: { p_membership_id: string; p_reason: string; p_status: string }
        Returns: boolean
      }
      school_division_escalation_actor_scope: {
        Args: {
          p_division_scope: string
          p_need_director?: boolean
          p_school_id: string
        }
        Returns: string
      }
      school_division_escalation_create: {
        Args: {
          p_category: string
          p_division_scope: string
          p_requested_action: string
          p_school_id: string
          p_subject: string
          p_summary: string
          p_target_membership_id?: string
          p_urgency: string
        }
        Returns: string
      }
      school_division_escalation_list: {
        Args: { p_division_scope: string; p_school_id: string }
        Returns: {
          category: string
          created_at: string
          created_by_membership_id: string
          director_response: string | null
          division_scope: string
          id: string
          requested_action: string
          resolved_at: string | null
          reviewed_at: string | null
          reviewed_by_membership_id: string | null
          school_id: string
          status: string
          subject: string
          summary: string
          target_membership_id: string | null
          updated_at: string
          urgency: string
        }[]
        SetofOptions: {
          from: "*"
          to: "school_division_escalations"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      school_division_escalation_review: {
        Args: { p_action: string; p_escalation_id: string; p_response: string }
        Returns: boolean
      }
      school_generate_student_invoices: {
        Args: { p_fee_structure_id: string; p_section_id?: string }
        Returns: number
      }
      school_hr_archive_staff_document: {
        Args: { p_document_id: string; p_reason: string }
        Returns: boolean
      }
      school_hr_director_has_finance_permission: {
        Args: { p_school_id: string }
        Returns: boolean
      }
      school_hr_get_invoice_publication_queue: {
        Args: { p_school_id: string }
        Returns: {
          amount: number
          balance: number
          created_at: string
          currency: string
          description: string
          due_date: string
          grade_label: string
          id: string
          invoice_number: string
          paid_amount: number
          published_at: string
          published_by: string
          status: string
          student_display_name: string
          student_membership_id: string
        }[]
      }
      school_hr_has_document_permission: {
        Args: { p_school_id: string; p_staff_membership_id: string }
        Returns: boolean
      }
      school_hr_publish_student_invoice: {
        Args: { p_invoice_id: string }
        Returns: Json
      }
      school_hr_record_staff_attendance: {
        Args: {
          p_attendance_date: string
          p_note?: string
          p_staff_membership_id: string
          p_status: string
        }
        Returns: string
      }
      school_hr_register_staff_document: {
        Args: {
          p_document_id: string
          p_document_type: string
          p_effective_date?: string
          p_expiry_date?: string
          p_file_size_bytes: number
          p_mime_type: string
          p_original_filename: string
          p_staff_membership_id: string
          p_storage_path: string
          p_title: string
        }
        Returns: string
      }
      school_hr_review_staff_leave: {
        Args: { p_approve: boolean; p_note?: string; p_request_id: string }
        Returns: boolean
      }
      school_initialize_default_ethiopian_grade_mappings: {
        Args: { p_school_id: string }
        Returns: number
      }
      school_is_active_division_director_for_grade: {
        Args: { p_grade_label: string; p_school_id: string }
        Returns: boolean
      }
      school_is_admin: { Args: { p_school_id: string }; Returns: boolean }
      school_is_assigned_to_section: {
        Args: { p_school_id: string; p_section_id: string }
        Returns: boolean
      }
      school_is_finance: { Args: { p_school_id: string }; Returns: boolean }
      school_is_homeroom_teacher: {
        Args: { p_school_id: string; p_section_id: string }
        Returns: boolean
      }
      school_is_manager: { Args: { p_school_id: string }; Returns: boolean }
      school_leadership_correct_attendance: {
        Args: {
          p_attendance_status: string
          p_note: string
          p_reason: string
          p_record_id: string
        }
        Returns: boolean
      }
      school_leadership_has_permission: {
        Args: {
          p_grade_label?: string
          p_permission: string
          p_school_id: string
          p_section_id?: string
          p_target_membership_id?: string
        }
        Returns: boolean
      }
      school_link_parent_students: {
        Args: {
          p_actor_id: string
          p_parent_membership_id: string
          p_student_membership_ids: string[]
        }
        Returns: number
      }
      school_list_division_grade_mappings: {
        Args: { p_school_id: string }
        Returns: {
          grade_label: string
          id: string
        }[]
      }
      school_list_pending_content_reviews: {
        Args: { p_school_id: string }
        Returns: {
          content_id: string
          content_type: string
          grade_label: string
          section_id: string
          subject_name: string
          submitted_at: string
          submitted_by_name: string
          title: string
        }[]
      }
      school_manager_save_academic_intervention: {
        Args: {
          p_academic_year_id: string
          p_action_plan: string
          p_category: string
          p_concern: string
          p_intervention_id?: string
          p_outcome?: string
          p_school_id: string
          p_section_id: string
          p_status: string
          p_student_membership_id: string
          p_subject_name: string
          p_target_date: string
        }
        Returns: string
      }
      school_manager_save_calendar_event: {
        Args: {
          p_all_day: boolean
          p_audience_type: string
          p_description: string
          p_ends_at: string
          p_event_id?: string
          p_event_type: string
          p_grade_label: string
          p_location: string
          p_reason: string
          p_school_id: string
          p_section_id: string
          p_starts_at: string
          p_status: string
          p_title: string
        }
        Returns: string
      }
      school_manager_save_curriculum_unit: {
        Args: {
          p_academic_year_id: string
          p_description: string
          p_expected_end: string
          p_expected_start: string
          p_grade_label: string
          p_is_active: boolean
          p_school_id: string
          p_sequence_number: number
          p_source_catalog_id?: string
          p_source_library_book_id?: string
          p_source_title: string
          p_source_type: string
          p_source_url: string
          p_source_verification: string
          p_subject_name: string
          p_title: string
          p_unit_code: string
          p_unit_id?: string
        }
        Returns: string
      }
      school_manager_save_schedule_entry: {
        Args: {
          p_academic_year_id: string
          p_effective_from: string
          p_effective_until: string
          p_ends_at: string
          p_entry_id?: string
          p_reason: string
          p_room_label: string
          p_school_id: string
          p_section_id: string
          p_starts_at: string
          p_status: string
          p_subject_name: string
          p_teacher_membership_id: string
          p_weekday: number
        }
        Returns: string
      }
      school_my_membership_id: {
        Args: { p_school_id: string }
        Returns: string
      }
      school_network_id: { Args: Record<PropertyKey, never>; Returns: string }
      school_next_invoice_number: {
        Args: { p_school_id: string }
        Returns: string
      }
      school_next_receipt_number: {
        Args: { p_school_id: string }
        Returns: string
      }
      school_next_student_number: {
        Args: { p_grade_label: string; p_school_id: string }
        Returns: number
      }
      school_parent_school_contacts: {
        Args: { p_student_membership_id: string }
        Returns: {
          contact_membership_id: string
          contact_name: string
          contact_role: string
          subject_name: string
        }[]
      }
      school_publish_term_results: {
        Args: { p_term_id: string }
        Returns: number
      }
      school_record_fee_payment: {
        Args: {
          p_amount: number
          p_invoice_id: string
          p_payment_method: string
          p_reference?: string
        }
        Returns: string
      }
      school_reopen_term_result: {
        Args: { p_reason: string; p_result_id: string }
        Returns: boolean
      }
      school_report_unpaid_invoice_to_admin: {
        Args: { p_invoice_id: string; p_note: string }
        Returns: string
      }
      school_resolve_finance_followup: {
        Args: { p_followup_id: string; p_note?: string }
        Returns: boolean
      }
      school_reverse_fee_payment: {
        Args: { p_payment_id: string; p_reason: string }
        Returns: boolean
      }
      school_review_announcement: {
        Args: {
          p_announcement_id: string
          p_approved: boolean
          p_feedback?: string
        }
        Returns: boolean
      }
      school_review_assessment: {
        Args: {
          p_approve: boolean
          p_assessment_id: string
          p_feedback?: string
        }
        Returns: boolean
      }
      school_review_behavior_report: {
        Args: {
          p_approve: boolean
          p_report_id: string
          p_review_note?: string
        }
        Returns: boolean
      }
      school_review_disciplinary_recommendation: {
        Args: {
          p_accept: boolean
          p_note?: string
          p_recommendation_id: string
        }
        Returns: boolean
      }
      school_review_homework: {
        Args: {
          p_approved: boolean
          p_feedback?: string
          p_homework_id: string
        }
        Returns: boolean
      }
      school_review_library_book: {
        Args: { p_approved: boolean; p_book_id: string; p_feedback?: string }
        Returns: boolean
      }
      school_review_quiz: {
        Args: { p_approved: boolean; p_feedback?: string; p_quiz_id: string }
        Returns: boolean
      }
      school_review_staff_change_request: {
        Args: { p_approve: boolean; p_note?: string; p_request_id: string }
        Returns: boolean
      }
      school_review_staff_conduct_report: {
        Args: { p_note?: string; p_report_id: string; p_status: string }
        Returns: boolean
      }
      school_review_teacher_assignment_recommendation: {
        Args: {
          p_accept: boolean
          p_note?: string
          p_recommendation_id: string
        }
        Returns: boolean
      }
      school_seed_default_grading_categories: {
        Args: {
          p_academic_year_id: string
          p_grade_label: string
          p_school_id: string
        }
        Returns: boolean
      }
      school_send_fee_reminder: {
        Args: { p_invoice_id: string; p_message?: string }
        Returns: number
      }
      school_set_current_academic_year: {
        Args: { p_academic_year_id: string }
        Returns: boolean
      }
      school_set_division_grade_mapping: {
        Args: {
          p_division_scope: string
          p_grade_label: string
          p_school_id: string
        }
        Returns: boolean
      }
      school_set_teacher_question_suspension: {
        Args: {
          p_reason?: string
          p_suspended: boolean
          p_teacher_membership_id: string
        }
        Returns: boolean
      }
      school_staff_submit_leave_request: {
        Args: {
          p_end_date: string
          p_leave_type: string
          p_reason: string
          p_school_id: string
          p_start_date: string
        }
        Returns: string
      }
      school_student_school_contacts: {
        Args: Record<PropertyKey, never>
        Returns: {
          contact_membership_id: string
          contact_name: string
          contact_role: string
          subject_name: string
        }[]
      }
      school_student_was_in_section_for_term: {
        Args: {
          p_section_id: string
          p_student_membership_id: string
          p_term_id: string
        }
        Returns: boolean
      }
      school_submit_announcement: {
        Args: { p_announcement_id: string }
        Returns: boolean
      }
      school_submit_assessment: {
        Args: { p_assessment_id: string }
        Returns: boolean
      }
      school_submit_homework: {
        Args: { p_homework_id: string }
        Returns: boolean
      }
      school_submit_library_book: {
        Args: { p_book_id: string; p_section_id: string }
        Returns: boolean
      }
      school_submit_quiz: { Args: { p_quiz_id: string }; Returns: boolean }
      school_submit_staff_conduct_report: {
        Args: {
          p_description: string
          p_report_type: string
          p_severity: string
          p_teacher_membership_id: string
        }
        Returns: string
      }
      school_submit_teacher_assignment_recommendation: {
        Args: {
          p_current_assignment_id?: string
          p_reason?: string
          p_recommendation_type: string
          p_requested_assignment_kind?: string
          p_requested_section_id?: string
          p_requested_subject_name?: string
          p_teacher_membership_id: string
        }
        Returns: string
      }
      school_teacher_parent_contacts: {
        Args: { p_student_membership_id: string }
        Returns: {
          parent_membership_id: string
          parent_name: string
        }[]
      }
      school_teacher_update_curriculum_progress: {
        Args: {
          p_section_id: string
          p_status: string
          p_teacher_note?: string
          p_unit_id: string
        }
        Returns: string
      }
      school_update_leadership_appointment: {
        Args: {
          p_appointment_id: string
          p_end_date?: string
          p_reason?: string
          p_status: string
        }
        Returns: boolean
      }
      school_update_leadership_permissions: {
        Args: {
          p_appointment_id: string
          p_permissions: string[]
          p_reason?: string
        }
        Returns: boolean
      }
      search_students_for_friend_requests: {
        Args: { _username: string }
        Returns: {
          avatar: string
          id: string
          level: number
          name: string
          username: string
          xp: number
        }[]
      }
      send_direct_message: {
        Args: { p_content: string; p_receiver_id: string }
        Returns: {
          content: string
          created_at: string
          id: string
          read: boolean | null
          receiver_id: string
          sender_id: string
        }
        SetofOptions: {
          from: "*"
          to: "messages"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      send_friend_request: {
        Args: { p_target_user_id: string }
        Returns: {
          created_at: string
          friend_id: string
          id: string
          status: string
          updated_at: string
          user_id: string
        }
        SetofOptions: {
          from: "*"
          to: "friends"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      send_group_message: {
        Args: {
          p_attachment_url?: string
          p_content: string
          p_group_id: string
          p_message_type?: string
          p_reply_to_id?: string
        }
        Returns: {
          attachment_url: string | null
          content: string
          created_at: string
          group_id: string
          id: string
          message_type: string
          reply_to_id: string | null
          sender_id: string
        }
        SetofOptions: {
          from: "*"
          to: "group_messages"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      set_initial_student_grade: { Args: { p_grade: string }; Returns: Json }
      set_my_age_and_guardian: {
        Args: { p_age: number; p_guardian_email?: string }
        Returns: string
      }
      set_upper_student_exam_target_once: {
        Args: { p_exam_date: string; p_exam_name: string }
        Returns: Json
      }
      start_study_session: {
        Args: {
          p_competition_id?: string
          p_mode?: string
          p_planned_duration?: number
        }
        Returns: {
          competition_id: string | null
          created_at: string
          duration: number | null
          end_time: string | null
          id: string
          mode: string | null
          paused_at: string | null
          paused_seconds: number
          planned_duration: number | null
          start_time: string
          status: string
          user_id: string
        }
        SetofOptions: {
          from: "*"
          to: "study_sessions"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      submit_ai_response_report: {
        Args: {
          p_conversation_id?: string
          p_description?: string
          p_reason: string
          p_response_text: string
          p_source: string
        }
        Returns: string
      }
      submit_daily_challenge_answer: {
        Args: { p_answer: string; p_question_id: string }
        Returns: Json
      }
      submit_early_quiz_answer: {
        Args: { p_answer: string; p_attempt_id: string; p_question_id: string }
        Returns: Json
      }
      submit_exam_result_secure: {
        Args: {
          p_answers: Json
          p_exam_type?: string
          p_question_ids: string[]
          p_quiz_id: string
          p_subject?: string
          p_submission_id: string
          p_time_taken: number
        }
        Returns: Json
      }
      submit_external_deletion_request: {
        Args: {
          p_email: string
          p_requester_note?: string
          p_username?: string
        }
        Returns: string
      }
      submit_quiz_result_secure: {
        Args: {
          p_answers: Json
          p_quiz_id: string
          p_submission_id: string
          p_time_taken: number
        }
        Returns: Json
      }
      super_admin_attach_existing_account: {
        Args: {
          p_reason: string
          p_school_id: string
          p_school_role: string
          p_school_username: string
          p_student_membership_ids?: string[]
          p_user_id: string
        }
        Returns: string
      }
      super_admin_get_network_alerts: {
        Args: Record<PropertyKey, never>
        Returns: {
          created_at: string
          detail: string
          kind: string
          school_id: string
          severity: string
          title: string
        }[]
      }
      super_admin_get_network_audit_logs: {
        Args: { p_limit?: number; p_offset?: number }
        Returns: {
          action: string
          actor_id: string
          actor_name: string
          created_at: string
          id: string
          metadata: Json
          target_id: string
          target_type: string
        }[]
      }
      super_admin_get_network_dashboard: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      super_admin_get_network_finance: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      super_admin_get_network_school_readiness: {
        Args: Record<PropertyKey, never>
        Returns: {
          active_leadership_appointment_count: number
          active_subject_count: number
          active_teacher_count: number
          current_academic_year_count: number
          current_section_count: number
          manager_count: number
          readiness_status: string
          school_code: string
          school_id: string
          school_name: string
          school_status: string
        }[]
      }
      super_admin_get_network_settings: {
        Args: Record<PropertyKey, never>
        Returns: {
          created_at: string
          id: string
          name: string
          updated_at: string
        }[]
      }
      super_admin_get_school_analytics: {
        Args: { p_school_id: string }
        Returns: Json
      }
      super_admin_get_school_onboarding_readiness: {
        Args: { p_school_id: string }
        Returns: Json
      }
      super_admin_list_network_people: {
        Args: {
          p_limit?: number
          p_offset?: number
          p_role?: string
          p_school_id?: string
          p_search?: string
        }
        Returns: {
          account_status: string
          created_at: string
          id: string
          membership_status: string
          name: string
          school_code: string
          school_id: string
          school_name: string
          school_role: string
          username: string
        }[]
      }
      super_admin_list_network_schools: {
        Args: { p_limit?: number; p_offset?: number; p_search?: string }
        Returns: {
          created_at: string
          id: string
          manager_count: number
          name: string
          school_code: string
          status: string
          student_count: number
        }[]
      }
      super_admin_register_school: {
        Args: { p_name: string; p_school_code: string }
        Returns: {
          created_at: string
          created_by: string
          id: string
          name: string
          network_id: string
          school_code: string
          status: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "schools"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      super_admin_set_school_membership_status: {
        Args: { p_membership_id: string; p_reason?: string; p_status: string }
        Returns: boolean
      }
      super_admin_set_school_status:
        | { Args: { p_school_id: string; p_status: string }; Returns: boolean }
        | {
            Args: { p_reason?: string; p_school_id: string; p_status: string }
            Returns: boolean
          }
      super_admin_update_network_name: {
        Args: { p_name: string }
        Returns: boolean
      }
      sync_student_achievement_progress: {
        Args: { p_requirement_type: string }
        Returns: Json
      }
      update_analytics: {
        Args: {
          p_avg_time: number
          p_correct: number
          p_subject: string
          p_total: number
          p_user_id: string
        }
        Returns: undefined
      }
      update_guardian_child_controls: {
        Args: {
          p_calls_enabled: boolean
          p_child_id: string
          p_direct_messages_enabled: boolean
          p_friend_requests_enabled: boolean
          p_multiplayer_enabled: boolean
          p_profile_public: boolean
          p_social_enabled: boolean
        }
        Returns: undefined
      }
      update_user_streak: { Args: { p_user_id: string }; Returns: Json }
      upsert_notification_device: {
        Args: {
          p_app_version?: string
          p_enabled?: boolean
          p_platform?: string
          p_token: string
        }
        Returns: {
          app_version: string | null
          created_at: string
          enabled: boolean
          id: string
          last_seen_at: string
          platform: string
          token: string
          updated_at: string
          user_id: string
        }
        SetofOptions: {
          from: "*"
          to: "notification_devices"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      wallet_action: {
        Args: { p_action: string; p_amount?: number; p_receiver_id?: string }
        Returns: Json
      }
    }
    Enums: {
      app_role:
        | "student"
        | "teacher"
        | "admin"
        | "manager"
        | "extreme_admin"
        | "finance"
        | "parent"
        | "super_admin"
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
    Enums: {
      app_role: [
        "student",
        "teacher",
        "admin",
        "manager",
        "extreme_admin",
        "finance",
        "parent",
        "super_admin",
      ],
    },
  },
} as const
