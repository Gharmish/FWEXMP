CREATE TYPE "public"."host_lead_stage" AS ENUM('new', 'qualified', 'applying', 'submitted', 'approved', 'lost');--> statement-breakpoint
CREATE TABLE "host_leads" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"conversation_id" uuid NOT NULL,
	"stage" "host_lead_stage" DEFAULT 'new' NOT NULL,
	"name" text,
	"city" text,
	"activity" text,
	"identity_type" "host_identity_type",
	"notes" text,
	"auth_user_id" uuid,
	"draft" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"identity_number" text,
	"iban" text,
	"documents" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"terms_accepted_at" timestamp with time zone,
	"terms_message_id" uuid,
	"application_id" uuid,
	"nudge_count" integer DEFAULT 0 NOT NULL,
	"last_nudge_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "host_leads_conversationId_unique" UNIQUE("conversation_id")
);
--> statement-breakpoint
ALTER TABLE "host_leads" ADD CONSTRAINT "host_leads_conversation_id_conversations_id_fk" FOREIGN KEY ("conversation_id") REFERENCES "public"."conversations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "host_leads" ADD CONSTRAINT "host_leads_application_id_host_applications_id_fk" FOREIGN KEY ("application_id") REFERENCES "public"."host_applications"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "host_leads_stage_idx" ON "host_leads" USING btree ("stage","updated_at");--> statement-breakpoint
-- Deny-by-default like every other table: the app reads and writes through
-- its BYPASSRLS role; the anon and authenticated API roles see nothing.
ALTER TABLE "host_leads" ENABLE ROW LEVEL SECURITY;
