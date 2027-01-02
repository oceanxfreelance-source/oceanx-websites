
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "public": {
          Tables: {
            "activity_logs": {
                  Row: {
                    "action": string,"actor_id": string | null,"actor_label": string,"created_at": string,"customer_id": string | null,"details": NonNullable<Json>,"entity_id": string | null,"entity_type": string,"id": string,"is_customer_visible": boolean,"message": string | null,"summary": string,"updated_at": string,"website_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "action": string,"actor_id"?: string | null,"actor_label"?: string,"created_at"?: string,"customer_id"?: string | null,"details"?: NonNullable<Json>,"entity_id"?: string | null,"entity_type": string,"id"?: string,"is_customer_visible"?: boolean,"message"?: string | null,"summary": string,"updated_at"?: string,"website_id"?: string | null
                  }
                  Update: {
                    "action"?: string,"actor_id"?: string | null,"actor_label"?: string,"created_at"?: string,"customer_id"?: string | null,"details"?: NonNullable<Json>,"entity_id"?: string | null,"entity_type"?: string,"id"?: string,"is_customer_visible"?: boolean,"message"?: string | null,"summary"?: string,"updated_at"?: string,"website_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "activity_logs_actor_id_fkey"
      columns: ["actor_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "activity_logs_customer_id_fkey"
      columns: ["customer_id"]
isOneToOne: false
      referencedRelation: "customers"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "activity_logs_website_id_fkey"
      columns: ["website_id"]
isOneToOne: false
      referencedRelation: "websites"
      referencedColumns: ["id"]
    }
                  ]
                },"change_requests": {
                  Row: {
                    "attachment_path": string | null,"category": string,"completed_at": string | null,"created_at": string,"customer_id": string,"description": string,"id": string,"number": number,"status": Database["public"]['Enums']["request_status"],"title": string,"updated_at": string,"website_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "attachment_path"?: string | null,"category": string,"completed_at"?: string | null,"created_at"?: string,"customer_id": string,"description": string,"id"?: string,"number"?: never,"status"?: Database["public"]['Enums']["request_status"],"title": string,"updated_at"?: string,"website_id": string
                  }
                  Update: {
                    "attachment_path"?: string | null,"category"?: string,"completed_at"?: string | null,"created_at"?: string,"customer_id"?: string,"description"?: string,"id"?: string,"number"?: never,"status"?: Database["public"]['Enums']["request_status"],"title"?: string,"updated_at"?: string,"website_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "change_requests_customer_id_fkey"
      columns: ["customer_id"]
isOneToOne: false
      referencedRelation: "customers"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "change_requests_website_id_fkey"
      columns: ["website_id"]
isOneToOne: false
      referencedRelation: "websites"
      referencedColumns: ["id"]
    }
                  ]
                },"customers": {
                  Row: {
                    "address": string | null,"business_name": string,"country": string,"created_at": string,"email": string,"full_name": string,"id": string,"industry": string,"phone": string | null,"profile_id": string | null,"status": Database["public"]['Enums']["account_status"],"updated_at": string,"whatsapp": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "address"?: string | null,"business_name": string,"country"?: string,"created_at"?: string,"email": string,"full_name": string,"id"?: string,"industry"?: string,"phone"?: string | null,"profile_id"?: string | null,"status"?: Database["public"]['Enums']["account_status"],"updated_at"?: string,"whatsapp"?: string | null
                  }
                  Update: {
                    "address"?: string | null,"business_name"?: string,"country"?: string,"created_at"?: string,"email"?: string,"full_name"?: string,"id"?: string,"industry"?: string,"phone"?: string | null,"profile_id"?: string | null,"status"?: Database["public"]['Enums']["account_status"],"updated_at"?: string,"whatsapp"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "customers_profile_id_fkey"
      columns: ["profile_id"]
isOneToOne: true
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"domains": {
                  Row: {
                    "created_at": string,"dns_records": NonNullable<Json>,"hostname": string,"id": string,"is_primary": boolean,"last_checked_at": string | null,"last_error": string | null,"provider_attached": boolean,"ssl_status": Database["public"]['Enums']["ssl_status"],"status": Database["public"]['Enums']["domain_status"],"updated_at": string,"verified_at": string | null,"website_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"dns_records"?: NonNullable<Json>,"hostname": string,"id"?: string,"is_primary"?: boolean,"last_checked_at"?: string | null,"last_error"?: string | null,"provider_attached"?: boolean,"ssl_status"?: Database["public"]['Enums']["ssl_status"],"status"?: Database["public"]['Enums']["domain_status"],"updated_at"?: string,"verified_at"?: string | null,"website_id": string
                  }
                  Update: {
                    "created_at"?: string,"dns_records"?: NonNullable<Json>,"hostname"?: string,"id"?: string,"is_primary"?: boolean,"last_checked_at"?: string | null,"last_error"?: string | null,"provider_attached"?: boolean,"ssl_status"?: Database["public"]['Enums']["ssl_status"],"status"?: Database["public"]['Enums']["domain_status"],"updated_at"?: string,"verified_at"?: string | null,"website_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "domains_website_id_fkey"
      columns: ["website_id"]
isOneToOne: false
      referencedRelation: "websites"
      referencedColumns: ["id"]
    }
                  ]
                },"enquiries": {
                  Row: {
                    "business_name": string | null,"created_at": string,"details": NonNullable<Json>,"email": string | null,"id": string,"industry": string | null,"kind": string,"message": string,"name": string,"phone": string | null,"status": Database["public"]['Enums']["enquiry_status"],"template_id": string | null,"updated_at": string,"website_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "business_name"?: string | null,"created_at"?: string,"details"?: NonNullable<Json>,"email"?: string | null,"id"?: string,"industry"?: string | null,"kind"?: string,"message"?: string,"name": string,"phone"?: string | null,"status"?: Database["public"]['Enums']["enquiry_status"],"template_id"?: string | null,"updated_at"?: string,"website_id"?: string | null
                  }
                  Update: {
                    "business_name"?: string | null,"created_at"?: string,"details"?: NonNullable<Json>,"email"?: string | null,"id"?: string,"industry"?: string | null,"kind"?: string,"message"?: string,"name"?: string,"phone"?: string | null,"status"?: Database["public"]['Enums']["enquiry_status"],"template_id"?: string | null,"updated_at"?: string,"website_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "enquiries_template_id_fkey"
      columns: ["template_id"]
isOneToOne: false
      referencedRelation: "templates"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "enquiries_website_id_fkey"
      columns: ["website_id"]
isOneToOne: false
      referencedRelation: "websites"
      referencedColumns: ["id"]
    }
                  ]
                },"notifications": {
                  Row: {
                    "body": string,"created_at": string,"customer_id": string | null,"dedupe_key": string | null,"email_attempts": number,"email_error": string | null,"email_status": string,"event": string,"id": string,"link": string | null,"read_at": string | null,"title": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "body"?: string,"created_at"?: string,"customer_id"?: string | null,"dedupe_key"?: string | null,"email_attempts"?: number,"email_error"?: string | null,"email_status"?: string,"event": string,"id"?: string,"link"?: string | null,"read_at"?: string | null,"title": string,"updated_at"?: string
                  }
                  Update: {
                    "body"?: string,"created_at"?: string,"customer_id"?: string | null,"dedupe_key"?: string | null,"email_attempts"?: number,"email_error"?: string | null,"email_status"?: string,"event"?: string,"id"?: string,"link"?: string | null,"read_at"?: string | null,"title"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "notifications_customer_id_fkey"
      columns: ["customer_id"]
isOneToOne: false
      referencedRelation: "customers"
      referencedColumns: ["id"]
    }
                  ]
                },"payments": {
                  Row: {
                    "amount": number,"covers_from": string | null,"covers_to": string | null,"created_at": string,"currency": string,"customer_id": string,"id": string,"method": string,"number": number,"payment_date": string,"provider": string | null,"provider_reference": string | null,"receipt_path": string | null,"reference": string | null,"rejection_reason": string | null,"status": Database["public"]['Enums']["payment_status"],"submitted_by": string | null,"subscription_id": string,"updated_at": string,"verified_at": string | null,"verified_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "amount": number,"covers_from"?: string | null,"covers_to"?: string | null,"created_at"?: string,"currency": string,"customer_id": string,"id"?: string,"method": string,"number"?: never,"payment_date": string,"provider"?: string | null,"provider_reference"?: string | null,"receipt_path"?: string | null,"reference"?: string | null,"rejection_reason"?: string | null,"status"?: Database["public"]['Enums']["payment_status"],"submitted_by"?: string | null,"subscription_id": string,"updated_at"?: string,"verified_at"?: string | null,"verified_by"?: string | null
                  }
                  Update: {
                    "amount"?: number,"covers_from"?: string | null,"covers_to"?: string | null,"created_at"?: string,"currency"?: string,"customer_id"?: string,"id"?: string,"method"?: string,"number"?: never,"payment_date"?: string,"provider"?: string | null,"provider_reference"?: string | null,"receipt_path"?: string | null,"reference"?: string | null,"rejection_reason"?: string | null,"status"?: Database["public"]['Enums']["payment_status"],"submitted_by"?: string | null,"subscription_id"?: string,"updated_at"?: string,"verified_at"?: string | null,"verified_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "payments_customer_id_fkey"
      columns: ["customer_id"]
isOneToOne: false
      referencedRelation: "customers"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "payments_submitted_by_fkey"
      columns: ["submitted_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "payments_subscription_id_fkey"
      columns: ["subscription_id"]
isOneToOne: false
      referencedRelation: "subscriptions"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "payments_verified_by_fkey"
      columns: ["verified_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"platform_settings": {
                  Row: {
                    "created_at": string,"id": string,"is_public": boolean,"key": string,"updated_at": string,"value": NonNullable<Json>
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"is_public"?: boolean,"key": string,"updated_at"?: string,"value": NonNullable<Json>
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"is_public"?: boolean,"key"?: string,"updated_at"?: string,"value"?: NonNullable<Json>
                  }
                  Relationships: [
                    
                  ]
                },"profiles": {
                  Row: {
                    "created_at": string,"email": string,"full_name": string,"id": string,"is_active": boolean,"phone": string | null,"role": Database["public"]['Enums']["user_role"],"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"email": string,"full_name"?: string,"id": string,"is_active"?: boolean,"phone"?: string | null,"role"?: Database["public"]['Enums']["user_role"],"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"email"?: string,"full_name"?: string,"id"?: string,"is_active"?: boolean,"phone"?: string | null,"role"?: Database["public"]['Enums']["user_role"],"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"backups": {
                  Row: {
                    "created_at": string,"files_saved": number,"files_waiting": number,"id": string,"path": string,"records": number,"size_bytes": number
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"files_saved": number,"files_waiting": number,"id"?: string,"path": string,"records": number,"size_bytes": number
                  }
                  Update: {
                    "created_at"?: string,"files_saved"?: number,"files_waiting"?: number,"id"?: string,"path"?: string,"records"?: number,"size_bytes"?: number
                  }
                  Relationships: [
                    
                  ]
                },"rate_limits": {
                  Row: {
                    "hits": number,"key": string,"window_start": string
                  }
                  ComputedFields: never
                  Insert: {
                    "hits"?: number,"key": string,"window_start"?: string
                  }
                  Update: {
                    "hits"?: number,"key"?: string,"window_start"?: string
                  }
                  Relationships: [
                    
                  ]
                },"subscription_plans": {
                  Row: {
                    "annual_price": number | null,"created_at": string,"currency": string,"description": string,"features": (string)[],"id": string,"includes_domain": boolean,"is_active": boolean,"is_featured": boolean,"monthly_price": number,"name": string,"position": number,"setup_fee": number,"slug": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "annual_price"?: number | null,"created_at"?: string,"currency"?: string,"description"?: string,"features"?: (string)[],"id"?: string,"includes_domain"?: boolean,"is_active"?: boolean,"is_featured"?: boolean,"monthly_price": number,"name": string,"position"?: number,"setup_fee"?: number,"slug": string,"updated_at"?: string
                  }
                  Update: {
                    "annual_price"?: number | null,"created_at"?: string,"currency"?: string,"description"?: string,"features"?: (string)[],"id"?: string,"includes_domain"?: boolean,"is_active"?: boolean,"is_featured"?: boolean,"monthly_price"?: number,"name"?: string,"position"?: number,"setup_fee"?: number,"slug"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"subscriptions": {
                  Row: {
                    "billing_cycle": Database["public"]['Enums']["billing_cycle"],"cancel_at_period_end": boolean,"cancelled_at": string | null,"created_at": string,"currency": string,"customer_id": string,"discount": number,"grace_period_days": number | null,"id": string,"plan_id": string,"price": number,"renewal_date": string | null,"setup_fee": number,"setup_fee_paid": boolean,"start_date": string | null,"status": Database["public"]['Enums']["subscription_status"],"suspended_at": string | null,"updated_at": string,"website_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "billing_cycle"?: Database["public"]['Enums']["billing_cycle"],"cancel_at_period_end"?: boolean,"cancelled_at"?: string | null,"created_at"?: string,"currency"?: string,"customer_id": string,"discount"?: number,"grace_period_days"?: number | null,"id"?: string,"plan_id": string,"price": number,"renewal_date"?: string | null,"setup_fee"?: number,"setup_fee_paid"?: boolean,"start_date"?: string | null,"status"?: Database["public"]['Enums']["subscription_status"],"suspended_at"?: string | null,"updated_at"?: string,"website_id": string
                  }
                  Update: {
                    "billing_cycle"?: Database["public"]['Enums']["billing_cycle"],"cancel_at_period_end"?: boolean,"cancelled_at"?: string | null,"created_at"?: string,"currency"?: string,"customer_id"?: string,"discount"?: number,"grace_period_days"?: number | null,"id"?: string,"plan_id"?: string,"price"?: number,"renewal_date"?: string | null,"setup_fee"?: number,"setup_fee_paid"?: boolean,"start_date"?: string | null,"status"?: Database["public"]['Enums']["subscription_status"],"suspended_at"?: string | null,"updated_at"?: string,"website_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "subscriptions_customer_id_fkey"
      columns: ["customer_id"]
isOneToOne: false
      referencedRelation: "customers"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "subscriptions_plan_id_fkey"
      columns: ["plan_id"]
isOneToOne: false
      referencedRelation: "subscription_plans"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "subscriptions_website_id_fkey"
      columns: ["website_id"]
isOneToOne: false
      referencedRelation: "websites"
      referencedColumns: ["id"]
    }
                  ]
                },"support_messages": {
                  Row: {
                    "attachment_path": string | null,"author_id": string | null,"body": string,"created_at": string,"customer_id": string,"from_staff": boolean,"id": string,"ticket_id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "attachment_path"?: string | null,"author_id"?: string | null,"body": string,"created_at"?: string,"customer_id": string,"from_staff"?: boolean,"id"?: string,"ticket_id": string,"updated_at"?: string
                  }
                  Update: {
                    "attachment_path"?: string | null,"author_id"?: string | null,"body"?: string,"created_at"?: string,"customer_id"?: string,"from_staff"?: boolean,"id"?: string,"ticket_id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "support_messages_author_id_fkey"
      columns: ["author_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "support_messages_ticket_id_customer_id_fkey"
      columns: ["ticket_id","customer_id"]
isOneToOne: false
      referencedRelation: "support_tickets"
      referencedColumns: ["id","customer_id"]
    }
                  ]
                },"support_tickets": {
                  Row: {
                    "category": string,"closed_at": string | null,"created_at": string,"customer_id": string,"id": string,"number": number,"priority": Database["public"]['Enums']["priority_level"],"status": Database["public"]['Enums']["ticket_status"],"subject": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "category": string,"closed_at"?: string | null,"created_at"?: string,"customer_id": string,"id"?: string,"number"?: never,"priority"?: Database["public"]['Enums']["priority_level"],"status"?: Database["public"]['Enums']["ticket_status"],"subject": string,"updated_at"?: string
                  }
                  Update: {
                    "category"?: string,"closed_at"?: string | null,"created_at"?: string,"customer_id"?: string,"id"?: string,"number"?: never,"priority"?: Database["public"]['Enums']["priority_level"],"status"?: Database["public"]['Enums']["ticket_status"],"subject"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "support_tickets_customer_id_fkey"
      columns: ["customer_id"]
isOneToOne: false
      referencedRelation: "customers"
      referencedColumns: ["id"]
    }
                  ]
                },"template_versions": {
                  Row: {
                    "changelog": string,"config": NonNullable<Json>,"created_at": string,"created_by": string | null,"default_content": NonNullable<Json>,"id": string,"template_id": string,"updated_at": string,"version": number
                  }
                  ComputedFields: never
                  Insert: {
                    "changelog"?: string,"config": NonNullable<Json>,"created_at"?: string,"created_by"?: string | null,"default_content"?: NonNullable<Json>,"id"?: string,"template_id": string,"updated_at"?: string,"version": number
                  }
                  Update: {
                    "changelog"?: string,"config"?: NonNullable<Json>,"created_at"?: string,"created_by"?: string | null,"default_content"?: NonNullable<Json>,"id"?: string,"template_id"?: string,"updated_at"?: string,"version"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "template_versions_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "template_versions_template_id_fkey"
      columns: ["template_id"]
isOneToOne: false
      referencedRelation: "templates"
      referencedColumns: ["id"]
    }
                  ]
                },"templates": {
                  Row: {
                    "created_at": string,"current_version_id": string | null,"description": string,"id": string,"industry": string,"name": string,"position": number,"preview_image_url": string | null,"slug": string,"status": Database["public"]['Enums']["template_status"],"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"current_version_id"?: string | null,"description"?: string,"id"?: string,"industry": string,"name": string,"position"?: number,"preview_image_url"?: string | null,"slug": string,"status"?: Database["public"]['Enums']["template_status"],"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"current_version_id"?: string | null,"description"?: string,"id"?: string,"industry"?: string,"name"?: string,"position"?: number,"preview_image_url"?: string | null,"slug"?: string,"status"?: Database["public"]['Enums']["template_status"],"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "templates_current_version_fk"
      columns: ["current_version_id"]
isOneToOne: false
      referencedRelation: "template_versions"
      referencedColumns: ["id"]
    }
                  ]
                },"website_content": {
                  Row: {
                    "collection": string,"created_at": string,"data": Json | null,"draft": Json | null,"draft_deleted": boolean,"draft_position": number | null,"id": string,"is_sample": boolean,"is_singleton": boolean,"position": number,"updated_at": string,"website_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "collection": string,"created_at"?: string,"data"?: Json | null,"draft"?: Json | null,"draft_deleted"?: boolean,"draft_position"?: number | null,"id"?: string,"is_sample"?: boolean,"is_singleton"?: boolean,"position"?: number,"updated_at"?: string,"website_id": string
                  }
                  Update: {
                    "collection"?: string,"created_at"?: string,"data"?: Json | null,"draft"?: Json | null,"draft_deleted"?: boolean,"draft_position"?: number | null,"id"?: string,"is_sample"?: boolean,"is_singleton"?: boolean,"position"?: number,"updated_at"?: string,"website_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "website_content_website_id_fkey"
      columns: ["website_id"]
isOneToOne: false
      referencedRelation: "websites"
      referencedColumns: ["id"]
    }
                  ]
                },"website_media": {
                  Row: {
                    "alt": string,"bucket": string,"created_at": string,"filename": string,"id": string,"mime_type": string,"path": string,"size_bytes": number,"updated_at": string,"uploaded_by": string | null,"url": string,"website_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "alt"?: string,"bucket": string,"created_at"?: string,"filename": string,"id"?: string,"mime_type": string,"path": string,"size_bytes": number,"updated_at"?: string,"uploaded_by"?: string | null,"url": string,"website_id": string
                  }
                  Update: {
                    "alt"?: string,"bucket"?: string,"created_at"?: string,"filename"?: string,"id"?: string,"mime_type"?: string,"path"?: string,"size_bytes"?: number,"updated_at"?: string,"uploaded_by"?: string | null,"url"?: string,"website_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "website_media_uploaded_by_fkey"
      columns: ["uploaded_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "website_media_website_id_fkey"
      columns: ["website_id"]
isOneToOne: false
      referencedRelation: "websites"
      referencedColumns: ["id"]
    }
                  ]
                },"website_pages": {
                  Row: {
                    "created_at": string,"id": string,"is_enabled": boolean,"position": number,"seo": NonNullable<Json>,"show_in_nav": boolean,"slug": string,"title": string,"updated_at": string,"website_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"is_enabled"?: boolean,"position"?: number,"seo"?: NonNullable<Json>,"show_in_nav"?: boolean,"slug": string,"title": string,"updated_at"?: string,"website_id": string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"is_enabled"?: boolean,"position"?: number,"seo"?: NonNullable<Json>,"show_in_nav"?: boolean,"slug"?: string,"title"?: string,"updated_at"?: string,"website_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "website_pages_website_id_fkey"
      columns: ["website_id"]
isOneToOne: false
      referencedRelation: "websites"
      referencedColumns: ["id"]
    }
                  ]
                },"website_sections": {
                  Row: {
                    "created_at": string,"id": string,"is_enabled": boolean,"page_id": string,"position": number,"settings": NonNullable<Json>,"type": string,"updated_at": string,"website_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"is_enabled"?: boolean,"page_id": string,"position"?: number,"settings"?: NonNullable<Json>,"type": string,"updated_at"?: string,"website_id": string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"is_enabled"?: boolean,"page_id"?: string,"position"?: number,"settings"?: NonNullable<Json>,"type"?: string,"updated_at"?: string,"website_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "website_sections_page_id_website_id_fkey"
      columns: ["page_id","website_id"]
isOneToOne: false
      referencedRelation: "website_pages"
      referencedColumns: ["id","website_id"]
    }
                  ]
                },"website_stats": {
                  Row: {
                    "count": number,"created_at": string,"day": string,"event": string,"id": string,"updated_at": string,"website_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "count"?: number,"created_at"?: string,"day": string,"event": string,"id"?: string,"updated_at"?: string,"website_id": string
                  }
                  Update: {
                    "count"?: number,"created_at"?: string,"day"?: string,"event"?: string,"id"?: string,"updated_at"?: string,"website_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "website_stats_website_id_fkey"
      columns: ["website_id"]
isOneToOne: false
      referencedRelation: "websites"
      referencedColumns: ["id"]
    }
                  ]
                },"websites": {
                  Row: {
                    "admin_approved_at": string | null,"admin_approved_by": string | null,"allow_platform_address": boolean,"created_at": string,"customer_id": string | null,"editable_fields": (string)[],"id": string,"is_demo": boolean,"name": string,"published_at": string | null,"seo": NonNullable<Json>,"slug": string,"status": Database["public"]['Enums']["website_status"],"status_before_suspension": Database["public"]['Enums']["website_status"] | null,"suspension_reason": string | null,"template_id": string,"template_version_id": string,"theme": NonNullable<Json>,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "admin_approved_at"?: string | null,"admin_approved_by"?: string | null,"allow_platform_address"?: boolean,"created_at"?: string,"customer_id"?: string | null,"editable_fields"?: (string)[],"id"?: string,"is_demo"?: boolean,"name": string,"published_at"?: string | null,"seo"?: NonNullable<Json>,"slug": string,"status"?: Database["public"]['Enums']["website_status"],"status_before_suspension"?: Database["public"]['Enums']["website_status"] | null,"suspension_reason"?: string | null,"template_id": string,"template_version_id": string,"theme"?: NonNullable<Json>,"updated_at"?: string
                  }
                  Update: {
                    "admin_approved_at"?: string | null,"admin_approved_by"?: string | null,"allow_platform_address"?: boolean,"created_at"?: string,"customer_id"?: string | null,"editable_fields"?: (string)[],"id"?: string,"is_demo"?: boolean,"name"?: string,"published_at"?: string | null,"seo"?: NonNullable<Json>,"slug"?: string,"status"?: Database["public"]['Enums']["website_status"],"status_before_suspension"?: Database["public"]['Enums']["website_status"] | null,"suspension_reason"?: string | null,"template_id"?: string,"template_version_id"?: string,"theme"?: NonNullable<Json>,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "websites_admin_approved_by_fkey"
      columns: ["admin_approved_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "websites_customer_id_fkey"
      columns: ["customer_id"]
isOneToOne: false
      referencedRelation: "customers"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "websites_template_id_fkey"
      columns: ["template_id"]
isOneToOne: false
      referencedRelation: "templates"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "websites_template_version_id_fkey"
      columns: ["template_version_id"]
isOneToOne: false
      referencedRelation: "template_versions"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
"create_login":
{ Args: { "p_email": string,"p_full_name"?: string }; Returns: string
                           },
"find_login":
{ Args: { "p_email": string }; Returns: { "id": string,"password_hash": string | null }[]
                           },
"login_password":
{ Args: { "p_user": string }; Returns: string | null
                           },
"start_session":
{ Args: { "p_token_hash": string,"p_user": string }; Returns: boolean
                           },
"waiting_session":
{ Args: { "p_token_hash": string }; Returns: string | null
                           },
"begin_two_step":
{ Args: { "p_secret": string,"p_user": string }; Returns: string | null
                           },
"two_step_secret":
{ Args: { "p_user": string }; Returns: string | null
                           },
"set_recovery_codes":
{ Args: { "p_codes": string[],"p_user": string }; Returns: undefined
                           },
"enable_two_step":
{ Args: { "p_codes": string[],"p_secret": string,"p_session_hash": string,"p_step": number,"p_user": string }; Returns: boolean
                           },
"take_code":
{ Args: { "p_code_hash": string | null,"p_step": number | null,"p_user": string }; Returns: boolean
                           },
"finish_session":
{ Args: { "p_code_hash": string | null,"p_new_hash": string,"p_step": number | null,"p_token_hash": string }; Returns: boolean
                           },
"recovery_codes_left":
{ Args: { "p_user": string }; Returns: number
                           },
"remove_two_step":
{ Args: { "p_keep_session"?: string,"p_user": string }; Returns: undefined
                           },
"set_challenge":
{ Args: { "p_challenge": string,"p_token_hash": string }; Returns: undefined
                           },
"take_challenge":
{ Args: { "p_token_hash": string }; Returns: string | null
                           },
"list_passkeys":
{ Args: { "p_user": string }; Returns: { "id": string,"public_key": string,"counter": number,"transports": string[],"name": string,"created_at": string,"last_used_at": string | null }[]
                           },
"add_passkey":
{ Args: { "p_codes": string[],"p_counter": number,"p_id": string,"p_name": string,"p_public_key": string,"p_session_hash": string,"p_transports": string[],"p_user": string }; Returns: boolean
                           },
"use_passkey":
{ Args: { "p_counter": number,"p_id": string,"p_new_hash": string,"p_token_hash": string }; Returns: boolean
                           },
"confirm_session":
{ Args: { "p_token_hash": string }; Returns: undefined
                           },
"remove_second_step":
{ Args: { "p_passkey": string | null,"p_user": string }; Returns: undefined
                           },
"has_authenticator":
{ Args: { "p_user": string }; Returns: boolean
                           },
"export_backup":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"files_to_copy":
{ Args: Record<PropertyKey, never>; Returns: { "bucket": string,"name": string,"size_bytes": number }[]
                           },
"file_copied":
{ Args: { "p_bucket": string,"p_name": string }; Returns: undefined
                           },
"expired_copies":
{ Args: Record<PropertyKey, never>; Returns: { "bucket": string,"name": string }[]
                           },
"forget_copy":
{ Args: { "p_bucket": string,"p_name": string }; Returns: undefined
                           },
"copies_count":
{ Args: Record<PropertyKey, never>; Returns: number
                           },
"session_profile":
{ Args: { "p_token_hash": string }; Returns: { "id": string,"email": string,"full_name": string,"phone": string | null,"role": Database["public"]["Enums"]["user_role"],"is_active": boolean,"can_set_password": boolean,"has_two_step": boolean,"just_confirmed": boolean }[]
                           },
"end_session":
{ Args: { "p_token_hash": string }; Returns: undefined
                           },
"create_password_link":
{ Args: { "p_token_hash": string,"p_user": string }; Returns: undefined
                           },
"use_password_link":
{ Args: { "p_session_hash": string,"p_token_hash": string }; Returns: boolean
                           },
"set_login_password":
{ Args: { "p_password_hash": string,"p_session_hash": string,"p_user": string }; Returns: undefined
                           },
"request_upload":
{ Args: { "p_bucket": string,"p_name": string,"p_size": number,"p_type": string }; Returns: undefined
                           },
"confirm_upload":
{ Args: { "p_bucket": string,"p_name": string }; Returns: undefined
                           },
"forget_object":
{ Args: { "p_bucket": string,"p_name": string }; Returns: undefined
                           },
"object_uploaded":
{ Args: { "p_bucket": string,"p_name": string }; Returns: boolean
                           },
"reserved_object":
{ Args: { "p_bucket": string,"p_name": string }; Returns: { "mime_type": string,"size_bytes": number }[]
                           },
"unfinished_uploads":
{ Args: Record<PropertyKey, never>; Returns: { "bucket": string,"name": string }[]
                           },
            "admin_log":
{ Args: { "p_action": string,"p_customer"?: string,"p_entity": string,"p_entity_type": string,"p_message"?: string,"p_summary": string,"p_visible"?: boolean,"p_website"?: string }; Returns: undefined
                           },
"admin_metrics":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"amount_due":
{ Args: { "p_periods"?: number,"p_subscription": string }; Returns: number
                           },
"apply_template":
{ Args: { "p_template": string,"p_website": string }; Returns: undefined
                           },
"business_today":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"can_access_object":
{ Args: { "p_bucket": string,"p_name": string }; Returns: boolean
                           },
"can_edit_content":
{ Args: { "p_collection": string,"p_website": string }; Returns: boolean
                           },
"change_subscription":
{ Args: { "p_action": string,"p_subscription": string }; Returns: undefined
                           },
"check_attachment":
{ Args: { "p_customer": string,"p_path": string }; Returns: string
                           },
"claim_notification_emails":
{ Args: { "p_limit"?: number }; Returns: {
              "body": string,
"created_at": string,
"customer_id": string | null,
"dedupe_key": string | null,
"email_attempts": number,
"email_error": string | null,
"email_status": string,
"event": string,
"id": string,
"link": string | null,
"read_at": string | null,
"title": string,
"updated_at": string
            }[]
                          SetofOptions: {
        from: "*"
        to: "notifications"
        isOneToOne: false
        isSetofReturn: true
      } },
"copy_template_content":
{ Args: { "p_sample": boolean,"p_version": string,"p_website": string }; Returns: undefined
                           },
"copy_template_layout":
{ Args: { "p_version": string,"p_website": string }; Returns: undefined
                           },
"create_change_request":
{ Args: { "p_attachment"?: string,"p_category": string,"p_description": string,"p_title": string,"p_website": string }; Returns: string
                           },
"create_subscription":
{ Args: { "p_cycle": Database["public"]['Enums']["billing_cycle"],"p_discount"?: number,"p_grace"?: number,"p_plan": string,"p_price"?: number,"p_setup_fee"?: number,"p_website": string }; Returns: string
                           },
"create_ticket":
{ Args: { "p_attachment"?: string,"p_body": string,"p_category": string,"p_subject": string }; Returns: string
                           },
"create_website":
{ Args: { "p_customer"?: string,"p_name": string,"p_slug": string,"p_template": string }; Returns: string
                           },
"discard_website_drafts":
{ Args: { "p_website": string }; Returns: undefined
                           },
"duplicate_template":
{ Args: { "p_name": string,"p_slug": string,"p_template": string }; Returns: string
                           },
"get_public_site":
{ Args: { "p_hostname"?: string,"p_slug"?: string }; Returns: Json
                           },
"is_admin":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"is_privileged":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"link_customer_profile":
{ Args: { "p_customer": string,"p_profile": string }; Returns: undefined
                           },
"mark_notifications_read":
{ Args: Record<PropertyKey, never>; Returns: undefined
                           },
"my_customer_id":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"notify":
{ Args: { "p_body"?: string,"p_customer": string,"p_dedupe"?: string,"p_event": string,"p_link"?: string,"p_title": string }; Returns: undefined
                           },
"owns_website":
{ Args: { "p_website": string }; Returns: boolean
                           },
"publish_checklist":
{ Args: { "p_website": string }; Returns: Json
                           },
"publish_website":
{ Args: { "p_website": string }; Returns: undefined
                           },
"publish_website_content":
{ Args: { "p_website": string }; Returns: number
                           },
"record_payment":
{ Args: { "p_amount": number,"p_method": string,"p_payment_date": string,"p_reference": string,"p_subscription": string }; Returns: string
                           },
"reject_payment":
{ Args: { "p_payment": string,"p_reason": string }; Returns: undefined
                           },
"reply_change_request":
{ Args: { "p_message": string,"p_request": string }; Returns: undefined
                           },
"reply_ticket":
{ Args: { "p_attachment"?: string,"p_body": string,"p_ticket": string }; Returns: undefined
                           },
"require_privileged":
{ Args: Record<PropertyKey, never>; Returns: undefined
                           },
"restore_website":
{ Args: { "p_website": string }; Returns: undefined
                           },
"run_billing_cycle":
{ Args: { "p_today"?: string }; Returns: Json
                           },
"save_template_version":
{ Args: { "p_changelog"?: string,"p_config": Json,"p_content": Json,"p_template": string }; Returns: string
                           },
"set_admin_role":
{ Args: { "p_admin": boolean,"p_profile": string }; Returns: undefined
                           },
"set_customer_status":
{ Args: { "p_customer": string,"p_status": Database["public"]['Enums']["account_status"] }; Returns: undefined
                           },
"set_primary_domain":
{ Args: { "p_domain": string }; Returns: undefined
                           },
"set_website_status":
{ Args: { "p_status": Database["public"]['Enums']["website_status"],"p_website": string }; Returns: undefined
                           },
"setting":
{ Args: { "p_key": string }; Returns: Json
                           },
"submit_payment":
{ Args: { "p_amount": number,"p_payment_date": string,"p_receipt_path": string,"p_reference": string,"p_subscription": string }; Returns: string
                           },
"submit_platform_enquiry":
{ Args: { "p_business": string,"p_email": string,"p_industry": string,"p_message": string,"p_name": string,"p_phone": string,"p_template": string }; Returns: string
                           },
"submit_site_enquiry":
{ Args: { "p_details": Json,"p_email": string,"p_kind": string,"p_message": string,"p_name": string,"p_phone": string,"p_website": string }; Returns: string
                           },
"suspend_website":
{ Args: { "p_reason"?: string,"p_website": string }; Returns: undefined
                           },
"take_rate_limit":
{ Args: { "p_key": string,"p_max": number,"p_window_seconds": number }; Returns: boolean
                           },
"track_site_event":
{ Args: { "p_event": string,"p_website": string }; Returns: undefined
                           },
"update_change_request":
{ Args: { "p_message"?: string,"p_request": string,"p_status": Database["public"]['Enums']["request_status"] }; Returns: undefined
                           },
"update_ticket":
{ Args: { "p_priority"?: Database["public"]['Enums']["priority_level"],"p_status": Database["public"]['Enums']["ticket_status"],"p_ticket": string }; Returns: undefined
                           },
"verify_payment":
{ Args: { "p_allow_short"?: boolean,"p_payment": string,"p_periods"?: number }; Returns: undefined
                           },
"write_log":
{ Args: { "p_action": string,"p_customer"?: string,"p_details"?: Json,"p_entity": string,"p_entity_type": string,"p_message"?: string,"p_summary": string,"p_visible"?: boolean,"p_website"?: string }; Returns: undefined
                           }
          }
          Enums: {
            "account_status": "active"|"suspended","billing_cycle": "monthly"|"annual","domain_status": "pending"|"active"|"error","enquiry_status": "new"|"contacted"|"converted"|"closed","payment_status": "pending"|"verified"|"rejected","priority_level": "low"|"normal"|"high"|"urgent","request_status": "submitted"|"reviewing"|"in_progress"|"waiting_for_customer"|"completed"|"rejected","ssl_status": "pending"|"active"|"error","subscription_status": "pending"|"active"|"past_due"|"suspended"|"cancelled"|"expired","template_status": "draft"|"active"|"archived","ticket_status": "open"|"in_progress"|"waiting_for_customer"|"resolved"|"closed","user_role": "super_admin"|"customer","website_status": "draft"|"setup_in_progress"|"awaiting_customer"|"awaiting_payment"|"ready_for_review"|"published"|"suspended"|"archived"
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
      Row: infer R
    }
    ? R
    : never
  : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
  ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
  : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "public": {
          Enums: {
            "account_status": ["active", "suspended"],"billing_cycle": ["monthly", "annual"],"domain_status": ["pending", "active", "error"],"enquiry_status": ["new", "contacted", "converted", "closed"],"payment_status": ["pending", "verified", "rejected"],"priority_level": ["low", "normal", "high", "urgent"],"request_status": ["submitted", "reviewing", "in_progress", "waiting_for_customer", "completed", "rejected"],"ssl_status": ["pending", "active", "error"],"subscription_status": ["pending", "active", "past_due", "suspended", "cancelled", "expired"],"template_status": ["draft", "active", "archived"],"ticket_status": ["open", "in_progress", "waiting_for_customer", "resolved", "closed"],"user_role": ["super_admin", "customer"],"website_status": ["draft", "setup_in_progress", "awaiting_customer", "awaiting_payment", "ready_for_review", "published", "suspended", "archived"]
          }
        }
} as const
