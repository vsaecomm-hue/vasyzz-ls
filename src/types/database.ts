
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "graphql_public": {
          Tables: {
            [_ in never]: never
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "graphql":
{ Args: { "extensions"?: Json,"operationName"?: string,"query"?: string,"variables"?: Json }; Returns: Json
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        },"public": {
          Tables: {
            "activity_days": {
                  Row: {
                    "active_kcal": number | null,"active_minutes": number | null,"avg_hr": number | null,"created_at": string,"day": string,"distance_km": number | null,"id": string,"resting_hr": number | null,"source": Database["public"]['Enums']["data_source"],"steps": number | null,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "active_kcal"?: number | null,"active_minutes"?: number | null,"avg_hr"?: number | null,"created_at"?: string,"day": string,"distance_km"?: number | null,"id"?: string,"resting_hr"?: number | null,"source"?: Database["public"]['Enums']["data_source"],"steps"?: number | null,"updated_at"?: string,"user_id"?: string
                  }
                  Update: {
                    "active_kcal"?: number | null,"active_minutes"?: number | null,"avg_hr"?: number | null,"created_at"?: string,"day"?: string,"distance_km"?: number | null,"id"?: string,"resting_hr"?: number | null,"source"?: Database["public"]['Enums']["data_source"],"steps"?: number | null,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"ai_conversations": {
                  Row: {
                    "created_at": string,"id": string,"title": string | null,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"title"?: string | null,"updated_at"?: string,"user_id"?: string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"title"?: string | null,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"ai_messages": {
                  Row: {
                    "client_id": string | null,"content": string,"conversation_id": string,"created_at": string,"id": string,"model": string | null,"provider": string | null,"role": string,"tool_data": Json | null,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "client_id"?: string | null,"content": string,"conversation_id": string,"created_at"?: string,"id"?: string,"model"?: string | null,"provider"?: string | null,"role": string,"tool_data"?: Json | null,"user_id"?: string
                  }
                  Update: {
                    "client_id"?: string | null,"content"?: string,"conversation_id"?: string,"created_at"?: string,"id"?: string,"model"?: string | null,"provider"?: string | null,"role"?: string,"tool_data"?: Json | null,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "ai_messages_conversation_id_user_id_fkey"
      columns: ["conversation_id","user_id"]
isOneToOne: false
      referencedRelation: "ai_conversations"
      referencedColumns: ["id","user_id"]
    }
                  ]
                },"biz_ad_spend": {
                  Row: {
                    "attributed_revenue": number | null,"campaign_id": string | null,"clicks": number | null,"client_id": string | null,"created_at": string,"day": string,"id": string,"impressions": number | null,"platform": string,"purchases": number | null,"source": Database["public"]['Enums']["data_source"],"spend": number,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "attributed_revenue"?: number | null,"campaign_id"?: string | null,"clicks"?: number | null,"client_id"?: string | null,"created_at"?: string,"day": string,"id"?: string,"impressions"?: number | null,"platform": string,"purchases"?: number | null,"source"?: Database["public"]['Enums']["data_source"],"spend": number,"updated_at"?: string,"user_id"?: string
                  }
                  Update: {
                    "attributed_revenue"?: number | null,"campaign_id"?: string | null,"clicks"?: number | null,"client_id"?: string | null,"created_at"?: string,"day"?: string,"id"?: string,"impressions"?: number | null,"platform"?: string,"purchases"?: number | null,"source"?: Database["public"]['Enums']["data_source"],"spend"?: number,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "biz_ad_spend_campaign_id_user_id_fkey"
      columns: ["campaign_id","user_id"]
isOneToOne: false
      referencedRelation: "biz_campaigns"
      referencedColumns: ["id","user_id"]
    }
                  ]
                },"biz_campaigns": {
                  Row: {
                    "created_at": string,"external_id": string | null,"id": string,"name": string,"platform": string,"product_id": string | null,"status": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"external_id"?: string | null,"id"?: string,"name": string,"platform": string,"product_id"?: string | null,"status"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Update: {
                    "created_at"?: string,"external_id"?: string | null,"id"?: string,"name"?: string,"platform"?: string,"product_id"?: string | null,"status"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "biz_campaigns_product_id_user_id_fkey"
      columns: ["product_id","user_id"]
isOneToOne: false
      referencedRelation: "biz_products"
      referencedColumns: ["id","user_id"]
    }
                  ]
                },"biz_expenses": {
                  Row: {
                    "amount": number,"category": string,"client_id": string | null,"created_at": string,"description": string | null,"id": string,"occurred_on": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "amount": number,"category"?: string,"client_id"?: string | null,"created_at"?: string,"description"?: string | null,"id"?: string,"occurred_on": string,"updated_at"?: string,"user_id"?: string
                  }
                  Update: {
                    "amount"?: number,"category"?: string,"client_id"?: string | null,"created_at"?: string,"description"?: string | null,"id"?: string,"occurred_on"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"biz_order_items": {
                  Row: {
                    "id": string,"name": string,"order_id": string,"product_id": string | null,"quantity": number,"unit_cost": number,"unit_price": number,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "id"?: string,"name": string,"order_id": string,"product_id"?: string | null,"quantity": number,"unit_cost"?: number,"unit_price": number,"user_id"?: string
                  }
                  Update: {
                    "id"?: string,"name"?: string,"order_id"?: string,"product_id"?: string | null,"quantity"?: number,"unit_cost"?: number,"unit_price"?: number,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "biz_order_items_order_id_user_id_fkey"
      columns: ["order_id","user_id"]
isOneToOne: false
      referencedRelation: "biz_orders"
      referencedColumns: ["id","user_id"]
    },{
      foreignKeyName: "biz_order_items_product_id_user_id_fkey"
      columns: ["product_id","user_id"]
isOneToOne: false
      referencedRelation: "biz_products"
      referencedColumns: ["id","user_id"]
    }
                  ]
                },"biz_orders": {
                  Row: {
                    "channel": string,"client_id": string | null,"created_at": string,"external_id": string | null,"fees": number,"id": string,"note": string | null,"order_number": string | null,"ordered_on": string,"product_cost": number,"refunds": number,"revenue": number,"shipping_cost": number,"source": Database["public"]['Enums']["data_source"],"status": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "channel"?: string,"client_id"?: string | null,"created_at"?: string,"external_id"?: string | null,"fees"?: number,"id"?: string,"note"?: string | null,"order_number"?: string | null,"ordered_on": string,"product_cost"?: number,"refunds"?: number,"revenue": number,"shipping_cost"?: number,"source"?: Database["public"]['Enums']["data_source"],"status"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Update: {
                    "channel"?: string,"client_id"?: string | null,"created_at"?: string,"external_id"?: string | null,"fees"?: number,"id"?: string,"note"?: string | null,"order_number"?: string | null,"ordered_on"?: string,"product_cost"?: number,"refunds"?: number,"revenue"?: number,"shipping_cost"?: number,"source"?: Database["public"]['Enums']["data_source"],"status"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"biz_products": {
                  Row: {
                    "active": boolean,"created_at": string,"external_id": string | null,"id": string,"name": string,"price": number | null,"shipping_cost": number | null,"sku": string | null,"supplier_id": string | null,"unit_cost": number | null,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"created_at"?: string,"external_id"?: string | null,"id"?: string,"name": string,"price"?: number | null,"shipping_cost"?: number | null,"sku"?: string | null,"supplier_id"?: string | null,"unit_cost"?: number | null,"updated_at"?: string,"user_id"?: string
                  }
                  Update: {
                    "active"?: boolean,"created_at"?: string,"external_id"?: string | null,"id"?: string,"name"?: string,"price"?: number | null,"shipping_cost"?: number | null,"sku"?: string | null,"supplier_id"?: string | null,"unit_cost"?: number | null,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "biz_products_supplier_id_user_id_fkey"
      columns: ["supplier_id","user_id"]
isOneToOne: false
      referencedRelation: "biz_suppliers"
      referencedColumns: ["id","user_id"]
    }
                  ]
                },"biz_suppliers": {
                  Row: {
                    "contact": string | null,"created_at": string,"id": string,"name": string,"notes": string | null,"updated_at": string,"user_id": string,"website": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "contact"?: string | null,"created_at"?: string,"id"?: string,"name": string,"notes"?: string | null,"updated_at"?: string,"user_id"?: string,"website"?: string | null
                  }
                  Update: {
                    "contact"?: string | null,"created_at"?: string,"id"?: string,"name"?: string,"notes"?: string | null,"updated_at"?: string,"user_id"?: string,"website"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"body_measurements": {
                  Row: {
                    "arm_l_cm": number | null,"arm_r_cm": number | null,"calf_cm": number | null,"chest_cm": number | null,"created_at": string,"hips_cm": number | null,"id": string,"measured_on": string,"neck_cm": number | null,"note": string | null,"shoulders_cm": number | null,"thigh_l_cm": number | null,"thigh_r_cm": number | null,"updated_at": string,"user_id": string,"waist_cm": number | null
                  }
                  ComputedFields: never
                  Insert: {
                    "arm_l_cm"?: number | null,"arm_r_cm"?: number | null,"calf_cm"?: number | null,"chest_cm"?: number | null,"created_at"?: string,"hips_cm"?: number | null,"id"?: string,"measured_on": string,"neck_cm"?: number | null,"note"?: string | null,"shoulders_cm"?: number | null,"thigh_l_cm"?: number | null,"thigh_r_cm"?: number | null,"updated_at"?: string,"user_id"?: string,"waist_cm"?: number | null
                  }
                  Update: {
                    "arm_l_cm"?: number | null,"arm_r_cm"?: number | null,"calf_cm"?: number | null,"chest_cm"?: number | null,"created_at"?: string,"hips_cm"?: number | null,"id"?: string,"measured_on"?: string,"neck_cm"?: number | null,"note"?: string | null,"shoulders_cm"?: number | null,"thigh_l_cm"?: number | null,"thigh_r_cm"?: number | null,"updated_at"?: string,"user_id"?: string,"waist_cm"?: number | null
                  }
                  Relationships: [
                    
                  ]
                },"body_weights": {
                  Row: {
                    "body_fat_pct": number | null,"created_at": string,"id": string,"measured_on": string,"note": string | null,"source": Database["public"]['Enums']["data_source"],"updated_at": string,"user_id": string,"weight_kg": number
                  }
                  ComputedFields: never
                  Insert: {
                    "body_fat_pct"?: number | null,"created_at"?: string,"id"?: string,"measured_on": string,"note"?: string | null,"source"?: Database["public"]['Enums']["data_source"],"updated_at"?: string,"user_id"?: string,"weight_kg": number
                  }
                  Update: {
                    "body_fat_pct"?: number | null,"created_at"?: string,"id"?: string,"measured_on"?: string,"note"?: string | null,"source"?: Database["public"]['Enums']["data_source"],"updated_at"?: string,"user_id"?: string,"weight_kg"?: number
                  }
                  Relationships: [
                    
                  ]
                },"cardio_sessions": {
                  Row: {
                    "avg_hr": number | null,"client_id": string | null,"created_at": string,"day": string,"distance_km": number | null,"duration_min": number,"external_id": string | null,"id": string,"kcal": number | null,"kind": string,"max_hr": number | null,"note": string | null,"source": Database["public"]['Enums']["data_source"],"started_at": string | null,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "avg_hr"?: number | null,"client_id"?: string | null,"created_at"?: string,"day": string,"distance_km"?: number | null,"duration_min": number,"external_id"?: string | null,"id"?: string,"kcal"?: number | null,"kind": string,"max_hr"?: number | null,"note"?: string | null,"source"?: Database["public"]['Enums']["data_source"],"started_at"?: string | null,"updated_at"?: string,"user_id"?: string
                  }
                  Update: {
                    "avg_hr"?: number | null,"client_id"?: string | null,"created_at"?: string,"day"?: string,"distance_km"?: number | null,"duration_min"?: number,"external_id"?: string | null,"id"?: string,"kcal"?: number | null,"kind"?: string,"max_hr"?: number | null,"note"?: string | null,"source"?: Database["public"]['Enums']["data_source"],"started_at"?: string | null,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"dashboard_widgets": {
                  Row: {
                    "position": number,"updated_at": string,"user_id": string,"visible": boolean,"widget_key": string
                  }
                  ComputedFields: never
                  Insert: {
                    "position"?: number,"updated_at"?: string,"user_id"?: string,"visible"?: boolean,"widget_key": string
                  }
                  Update: {
                    "position"?: number,"updated_at"?: string,"user_id"?: string,"visible"?: boolean,"widget_key"?: string
                  }
                  Relationships: [
                    
                  ]
                },"english_journal": {
                  Row: {
                    "body": string,"created_at": string,"entry_on": string,"id": string,"title": string | null,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "body": string,"created_at"?: string,"entry_on": string,"id"?: string,"title"?: string | null,"updated_at"?: string,"user_id"?: string
                  }
                  Update: {
                    "body"?: string,"created_at"?: string,"entry_on"?: string,"id"?: string,"title"?: string | null,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"english_sessions": {
                  Row: {
                    "activity": string,"client_id": string | null,"created_at": string,"id": string,"minutes": number,"note": string | null,"practiced_on": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "activity"?: string,"client_id"?: string | null,"created_at"?: string,"id"?: string,"minutes": number,"note"?: string | null,"practiced_on": string,"updated_at"?: string,"user_id"?: string
                  }
                  Update: {
                    "activity"?: string,"client_id"?: string | null,"created_at"?: string,"id"?: string,"minutes"?: number,"note"?: string | null,"practiced_on"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"english_vocab": {
                  Row: {
                    "created_at": string,"example": string | null,"id": string,"mastered": boolean,"meaning": string | null,"next_review_on": string | null,"review_step": number,"term": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"example"?: string | null,"id"?: string,"mastered"?: boolean,"meaning"?: string | null,"next_review_on"?: string | null,"review_step"?: number,"term": string,"updated_at"?: string,"user_id"?: string
                  }
                  Update: {
                    "created_at"?: string,"example"?: string | null,"id"?: string,"mastered"?: boolean,"meaning"?: string | null,"next_review_on"?: string | null,"review_step"?: number,"term"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"events": {
                  Row: {
                    "all_day": boolean,"created_at": string,"ends_at": string | null,"id": string,"notes": string | null,"starts_at": string,"title": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "all_day"?: boolean,"created_at"?: string,"ends_at"?: string | null,"id"?: string,"notes"?: string | null,"starts_at": string,"title": string,"updated_at"?: string,"user_id"?: string
                  }
                  Update: {
                    "all_day"?: boolean,"created_at"?: string,"ends_at"?: string | null,"id"?: string,"notes"?: string | null,"starts_at"?: string,"title"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"exercises": {
                  Row: {
                    "created_at": string,"equipment": string | null,"id": string,"muscle_group": string,"name": string,"notes": string | null,"updated_at": string,"user_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"equipment"?: string | null,"id"?: string,"muscle_group": string,"name": string,"notes"?: string | null,"updated_at"?: string,"user_id"?: string | null
                  }
                  Update: {
                    "created_at"?: string,"equipment"?: string | null,"id"?: string,"muscle_group"?: string,"name"?: string,"notes"?: string | null,"updated_at"?: string,"user_id"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"finance_categories": {
                  Row: {
                    "archived": boolean,"created_at": string,"icon": string | null,"id": string,"kind": Database["public"]['Enums']["txn_kind"],"monthly_budget": number | null,"name": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "archived"?: boolean,"created_at"?: string,"icon"?: string | null,"id"?: string,"kind": Database["public"]['Enums']["txn_kind"],"monthly_budget"?: number | null,"name": string,"updated_at"?: string,"user_id"?: string
                  }
                  Update: {
                    "archived"?: boolean,"created_at"?: string,"icon"?: string | null,"id"?: string,"kind"?: Database["public"]['Enums']["txn_kind"],"monthly_budget"?: number | null,"name"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"food_entries": {
                  Row: {
                    "carbs_g": number,"client_id": string | null,"created_at": string,"eaten_on": string,"fat_g": number,"food_id": string | null,"grams": number,"id": string,"kcal": number,"meal": Database["public"]['Enums']["meal_type"],"name": string,"note": string | null,"protein_g": number,"quantity": number,"source": Database["public"]['Enums']["data_source"],"state": Database["public"]['Enums']["food_state"],"unit": string,"unit_label": string | null,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "carbs_g"?: number,"client_id"?: string | null,"created_at"?: string,"eaten_on": string,"fat_g"?: number,"food_id"?: string | null,"grams": number,"id"?: string,"kcal": number,"meal"?: Database["public"]['Enums']["meal_type"],"name": string,"note"?: string | null,"protein_g"?: number,"quantity": number,"source"?: Database["public"]['Enums']["data_source"],"state"?: Database["public"]['Enums']["food_state"],"unit"?: string,"unit_label"?: string | null,"updated_at"?: string,"user_id"?: string
                  }
                  Update: {
                    "carbs_g"?: number,"client_id"?: string | null,"created_at"?: string,"eaten_on"?: string,"fat_g"?: number,"food_id"?: string | null,"grams"?: number,"id"?: string,"kcal"?: number,"meal"?: Database["public"]['Enums']["meal_type"],"name"?: string,"note"?: string | null,"protein_g"?: number,"quantity"?: number,"source"?: Database["public"]['Enums']["data_source"],"state"?: Database["public"]['Enums']["food_state"],"unit"?: string,"unit_label"?: string | null,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "food_entries_food_id_user_id_fkey"
      columns: ["food_id","user_id"]
isOneToOne: false
      referencedRelation: "foods"
      referencedColumns: ["id","user_id"]
    }
                  ]
                },"foods": {
                  Row: {
                    "barcode": string | null,"brand": string | null,"carbs_100": number,"created_at": string,"fat_100": number,"fiber_100": number | null,"id": string,"is_favorite": boolean,"kcal_100": number,"last_used_at": string | null,"name": string,"protein_100": number,"reference_id": string | null,"salt_100": number | null,"source": Database["public"]['Enums']["data_source"],"state": Database["public"]['Enums']["food_state"],"sugar_100": number | null,"times_used": number,"unit_grams": number | null,"unit_label": string | null,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "barcode"?: string | null,"brand"?: string | null,"carbs_100"?: number,"created_at"?: string,"fat_100"?: number,"fiber_100"?: number | null,"id"?: string,"is_favorite"?: boolean,"kcal_100": number,"last_used_at"?: string | null,"name": string,"protein_100"?: number,"reference_id"?: string | null,"salt_100"?: number | null,"source"?: Database["public"]['Enums']["data_source"],"state"?: Database["public"]['Enums']["food_state"],"sugar_100"?: number | null,"times_used"?: number,"unit_grams"?: number | null,"unit_label"?: string | null,"updated_at"?: string,"user_id"?: string
                  }
                  Update: {
                    "barcode"?: string | null,"brand"?: string | null,"carbs_100"?: number,"created_at"?: string,"fat_100"?: number,"fiber_100"?: number | null,"id"?: string,"is_favorite"?: boolean,"kcal_100"?: number,"last_used_at"?: string | null,"name"?: string,"protein_100"?: number,"reference_id"?: string | null,"salt_100"?: number | null,"source"?: Database["public"]['Enums']["data_source"],"state"?: Database["public"]['Enums']["food_state"],"sugar_100"?: number | null,"times_used"?: number,"unit_grams"?: number | null,"unit_label"?: string | null,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "foods_reference_id_fkey"
      columns: ["reference_id"]
isOneToOne: false
      referencedRelation: "reference_foods"
      referencedColumns: ["id"]
    }
                  ]
                },"goals": {
                  Row: {
                    "area": string,"completed_at": string | null,"created_at": string,"current_value": number,"id": string,"metric": string | null,"period": string,"period_end": string,"period_start": string,"status": string,"target_value": number | null,"title": string,"unit": string | null,"updated_at": string,"user_id": string,"goal_progress": number | null
                  }
                  ComputedFields: "goal_progress"
                  Insert: {
                    "area"?: string,"completed_at"?: string | null,"created_at"?: string,"current_value"?: number,"id"?: string,"metric"?: string | null,"period": string,"period_end": string,"period_start": string,"status"?: string,"target_value"?: number | null,"title": string,"unit"?: string | null,"updated_at"?: string,"user_id"?: string
                  }
                  Update: {
                    "area"?: string,"completed_at"?: string | null,"created_at"?: string,"current_value"?: number,"id"?: string,"metric"?: string | null,"period"?: string,"period_end"?: string,"period_start"?: string,"status"?: string,"target_value"?: number | null,"title"?: string,"unit"?: string | null,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"habit_logs": {
                  Row: {
                    "count": number,"created_at": string,"day": string,"habit_id": string,"id": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "count"?: number,"created_at"?: string,"day": string,"habit_id": string,"id"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Update: {
                    "count"?: number,"created_at"?: string,"day"?: string,"habit_id"?: string,"id"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "habit_logs_habit_id_user_id_fkey"
      columns: ["habit_id","user_id"]
isOneToOne: false
      referencedRelation: "habits"
      referencedColumns: ["id","user_id"]
    }
                  ]
                },"habits": {
                  Row: {
                    "archived": boolean,"created_at": string,"days_of_week": (number)[] | null,"frequency": string,"icon": string | null,"id": string,"name": string,"position": number,"target_count": number,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "archived"?: boolean,"created_at"?: string,"days_of_week"?: (number)[] | null,"frequency"?: string,"icon"?: string | null,"id"?: string,"name": string,"position"?: number,"target_count"?: number,"updated_at"?: string,"user_id"?: string
                  }
                  Update: {
                    "archived"?: boolean,"created_at"?: string,"days_of_week"?: (number)[] | null,"frequency"?: string,"icon"?: string | null,"id"?: string,"name"?: string,"position"?: number,"target_count"?: number,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"ingest_tokens": {
                  Row: {
                    "created_at": string,"id": string,"last_used_at": string | null,"name": string,"prefix": string,"token_hash": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"last_used_at"?: string | null,"name": string,"prefix": string,"token_hash": string,"user_id"?: string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"last_used_at"?: string | null,"name"?: string,"prefix"?: string,"token_hash"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"integrations": {
                  Row: {
                    "created_at": string,"last_sync_at": string | null,"provider": string,"settings": NonNullable<Json>,"status": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"last_sync_at"?: string | null,"provider": string,"settings"?: NonNullable<Json>,"status"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Update: {
                    "created_at"?: string,"last_sync_at"?: string | null,"provider"?: string,"settings"?: NonNullable<Json>,"status"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"profiles": {
                  Row: {
                    "birth_date": string | null,"created_at": string,"currency": string,"display_name": string | null,"height_cm": number | null,"locale": string,"sex": string | null,"show_business": boolean,"timezone": string,"unit_system": Database["public"]['Enums']["unit_system"],"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "birth_date"?: string | null,"created_at"?: string,"currency"?: string,"display_name"?: string | null,"height_cm"?: number | null,"locale"?: string,"sex"?: string | null,"show_business"?: boolean,"timezone"?: string,"unit_system"?: Database["public"]['Enums']["unit_system"],"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "birth_date"?: string | null,"created_at"?: string,"currency"?: string,"display_name"?: string | null,"height_cm"?: number | null,"locale"?: string,"sex"?: string | null,"show_business"?: boolean,"timezone"?: string,"unit_system"?: Database["public"]['Enums']["unit_system"],"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"progress_photos": {
                  Row: {
                    "created_at": string,"id": string,"note": string | null,"pose": string,"storage_path": string,"taken_on": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"note"?: string | null,"pose"?: string,"storage_path": string,"taken_on": string,"user_id"?: string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"note"?: string | null,"pose"?: string,"storage_path"?: string,"taken_on"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"push_subscriptions": {
                  Row: {
                    "auth": string,"created_at": string,"device": string | null,"endpoint": string,"id": string,"last_used_at": string | null,"p256dh": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "auth": string,"created_at"?: string,"device"?: string | null,"endpoint": string,"id"?: string,"last_used_at"?: string | null,"p256dh": string,"user_id"?: string
                  }
                  Update: {
                    "auth"?: string,"created_at"?: string,"device"?: string | null,"endpoint"?: string,"id"?: string,"last_used_at"?: string | null,"p256dh"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"reference_foods": {
                  Row: {
                    "aliases": (string)[],"carbs_100": number,"fat_100": number,"id": string,"kcal_100": number,"name": string,"protein_100": number,"source": string,"state": Database["public"]['Enums']["food_state"],"unit_grams": number | null,"unit_label": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "aliases"?: (string)[],"carbs_100": number,"fat_100": number,"id"?: string,"kcal_100": number,"name": string,"protein_100": number,"source"?: string,"state"?: Database["public"]['Enums']["food_state"],"unit_grams"?: number | null,"unit_label"?: string | null
                  }
                  Update: {
                    "aliases"?: (string)[],"carbs_100"?: number,"fat_100"?: number,"id"?: string,"kcal_100"?: number,"name"?: string,"protein_100"?: number,"source"?: string,"state"?: Database["public"]['Enums']["food_state"],"unit_grams"?: number | null,"unit_label"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"reminder_deliveries": {
                  Row: {
                    "fire_key": string,"reminder_id": string,"sent_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "fire_key": string,"reminder_id": string,"sent_at"?: string,"user_id": string
                  }
                  Update: {
                    "fire_key"?: string,"reminder_id"?: string,"sent_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "reminder_deliveries_reminder_id_fkey"
      columns: ["reminder_id"]
isOneToOne: false
      referencedRelation: "reminders"
      referencedColumns: ["id"]
    }
                  ]
                },"reminders": {
                  Row: {
                    "created_at": string,"days_of_week": (number)[] | null,"enabled": boolean,"entity_id": string | null,"entity_type": string,"id": string,"remind_at": string | null,"remind_time": string | null,"title": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"days_of_week"?: (number)[] | null,"enabled"?: boolean,"entity_id"?: string | null,"entity_type": string,"id"?: string,"remind_at"?: string | null,"remind_time"?: string | null,"title": string,"updated_at"?: string,"user_id"?: string
                  }
                  Update: {
                    "created_at"?: string,"days_of_week"?: (number)[] | null,"enabled"?: boolean,"entity_id"?: string | null,"entity_type"?: string,"id"?: string,"remind_at"?: string | null,"remind_time"?: string | null,"title"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"routine_exercises": {
                  Row: {
                    "exercise_id": string,"id": string,"notes": string | null,"position": number,"rest_seconds": number | null,"routine_id": string,"target_reps_max": number | null,"target_reps_min": number | null,"target_sets": number,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "exercise_id": string,"id"?: string,"notes"?: string | null,"position"?: number,"rest_seconds"?: number | null,"routine_id": string,"target_reps_max"?: number | null,"target_reps_min"?: number | null,"target_sets"?: number,"user_id"?: string
                  }
                  Update: {
                    "exercise_id"?: string,"id"?: string,"notes"?: string | null,"position"?: number,"rest_seconds"?: number | null,"routine_id"?: string,"target_reps_max"?: number | null,"target_reps_min"?: number | null,"target_sets"?: number,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "routine_exercises_exercise_id_fkey"
      columns: ["exercise_id"]
isOneToOne: false
      referencedRelation: "exercises"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "routine_exercises_routine_id_user_id_fkey"
      columns: ["routine_id","user_id"]
isOneToOne: false
      referencedRelation: "routines"
      referencedColumns: ["id","user_id"]
    }
                  ]
                },"routines": {
                  Row: {
                    "archived": boolean,"created_at": string,"id": string,"name": string,"notes": string | null,"position": number,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "archived"?: boolean,"created_at"?: string,"id"?: string,"name": string,"notes"?: string | null,"position"?: number,"updated_at"?: string,"user_id"?: string
                  }
                  Update: {
                    "archived"?: boolean,"created_at"?: string,"id"?: string,"name"?: string,"notes"?: string | null,"position"?: number,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"saved_meal_items": {
                  Row: {
                    "carbs_g": number,"fat_g": number,"food_id": string | null,"grams": number,"id": string,"kcal": number,"name": string,"position": number,"protein_g": number,"quantity": number,"saved_meal_id": string,"state": Database["public"]['Enums']["food_state"],"unit": string,"unit_label": string | null,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "carbs_g"?: number,"fat_g"?: number,"food_id"?: string | null,"grams": number,"id"?: string,"kcal": number,"name": string,"position"?: number,"protein_g"?: number,"quantity": number,"saved_meal_id": string,"state"?: Database["public"]['Enums']["food_state"],"unit"?: string,"unit_label"?: string | null,"user_id"?: string
                  }
                  Update: {
                    "carbs_g"?: number,"fat_g"?: number,"food_id"?: string | null,"grams"?: number,"id"?: string,"kcal"?: number,"name"?: string,"position"?: number,"protein_g"?: number,"quantity"?: number,"saved_meal_id"?: string,"state"?: Database["public"]['Enums']["food_state"],"unit"?: string,"unit_label"?: string | null,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "saved_meal_items_food_id_user_id_fkey"
      columns: ["food_id","user_id"]
isOneToOne: false
      referencedRelation: "foods"
      referencedColumns: ["id","user_id"]
    },{
      foreignKeyName: "saved_meal_items_saved_meal_id_user_id_fkey"
      columns: ["saved_meal_id","user_id"]
isOneToOne: false
      referencedRelation: "saved_meals"
      referencedColumns: ["id","user_id"]
    }
                  ]
                },"saved_meals": {
                  Row: {
                    "created_at": string,"id": string,"meal": Database["public"]['Enums']["meal_type"] | null,"name": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"meal"?: Database["public"]['Enums']["meal_type"] | null,"name": string,"updated_at"?: string,"user_id"?: string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"meal"?: Database["public"]['Enums']["meal_type"] | null,"name"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"savings_goals": {
                  Row: {
                    "archived": boolean,"created_at": string,"icon": string | null,"id": string,"name": string,"position": number,"slug": string,"target_amount": number | null,"target_date": string | null,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "archived"?: boolean,"created_at"?: string,"icon"?: string | null,"id"?: string,"name": string,"position"?: number,"slug": string,"target_amount"?: number | null,"target_date"?: string | null,"updated_at"?: string,"user_id"?: string
                  }
                  Update: {
                    "archived"?: boolean,"created_at"?: string,"icon"?: string | null,"id"?: string,"name"?: string,"position"?: number,"slug"?: string,"target_amount"?: number | null,"target_date"?: string | null,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"savings_movements": {
                  Row: {
                    "amount": number,"client_id": string | null,"created_at": string,"goal_id": string,"id": string,"note": string | null,"occurred_on": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "amount": number,"client_id"?: string | null,"created_at"?: string,"goal_id": string,"id"?: string,"note"?: string | null,"occurred_on": string,"user_id"?: string
                  }
                  Update: {
                    "amount"?: number,"client_id"?: string | null,"created_at"?: string,"goal_id"?: string,"id"?: string,"note"?: string | null,"occurred_on"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "savings_movements_goal_id_user_id_fkey"
      columns: ["goal_id","user_id"]
isOneToOne: false
      referencedRelation: "savings_goals"
      referencedColumns: ["id","user_id"]
    },{
      foreignKeyName: "savings_movements_goal_id_user_id_fkey"
      columns: ["goal_id","user_id"]
isOneToOne: false
      referencedRelation: "v_savings_balance"
      referencedColumns: ["goal_id","user_id"]
    }
                  ]
                },"sleep_logs": {
                  Row: {
                    "bed_at": string | null,"created_at": string,"duration_min": number,"id": string,"night_of": string,"note": string | null,"quality": number | null,"source": Database["public"]['Enums']["data_source"],"updated_at": string,"user_id": string,"wake_at": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "bed_at"?: string | null,"created_at"?: string,"duration_min": number,"id"?: string,"night_of": string,"note"?: string | null,"quality"?: number | null,"source"?: Database["public"]['Enums']["data_source"],"updated_at"?: string,"user_id"?: string,"wake_at"?: string | null
                  }
                  Update: {
                    "bed_at"?: string | null,"created_at"?: string,"duration_min"?: number,"id"?: string,"night_of"?: string,"note"?: string | null,"quality"?: number | null,"source"?: Database["public"]['Enums']["data_source"],"updated_at"?: string,"user_id"?: string,"wake_at"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"subscriptions": {
                  Row: {
                    "active": boolean,"amount": number,"billing_cycle": string,"category_id": string | null,"created_at": string,"currency": string,"id": string,"last_charged_on": string | null,"name": string,"next_charge_on": string | null,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"amount": number,"billing_cycle"?: string,"category_id"?: string | null,"created_at"?: string,"currency"?: string,"id"?: string,"last_charged_on"?: string | null,"name": string,"next_charge_on"?: string | null,"updated_at"?: string,"user_id"?: string
                  }
                  Update: {
                    "active"?: boolean,"amount"?: number,"billing_cycle"?: string,"category_id"?: string | null,"created_at"?: string,"currency"?: string,"id"?: string,"last_charged_on"?: string | null,"name"?: string,"next_charge_on"?: string | null,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "subscriptions_category_id_user_id_fkey"
      columns: ["category_id","user_id"]
isOneToOne: false
      referencedRelation: "finance_categories"
      referencedColumns: ["id","user_id"]
    }
                  ]
                },"supplement_logs": {
                  Row: {
                    "amount": number,"client_id": string | null,"created_at": string,"day": string,"id": string,"supplement_id": string,"taken_at": string,"unit": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "amount": number,"client_id"?: string | null,"created_at"?: string,"day": string,"id"?: string,"supplement_id": string,"taken_at"?: string,"unit": string,"user_id"?: string
                  }
                  Update: {
                    "amount"?: number,"client_id"?: string | null,"created_at"?: string,"day"?: string,"id"?: string,"supplement_id"?: string,"taken_at"?: string,"unit"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "supplement_logs_supplement_id_user_id_fkey"
      columns: ["supplement_id","user_id"]
isOneToOne: false
      referencedRelation: "supplements"
      referencedColumns: ["id","user_id"]
    }
                  ]
                },"supplements": {
                  Row: {
                    "active": boolean,"created_at": string,"default_amount": number,"id": string,"name": string,"schedule_time": string | null,"unit": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"created_at"?: string,"default_amount": number,"id"?: string,"name": string,"schedule_time"?: string | null,"unit": string,"updated_at"?: string,"user_id"?: string
                  }
                  Update: {
                    "active"?: boolean,"created_at"?: string,"default_amount"?: number,"id"?: string,"name"?: string,"schedule_time"?: string | null,"unit"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"tasks": {
                  Row: {
                    "client_id": string | null,"completed_at": string | null,"created_at": string,"due_on": string | null,"due_time": string | null,"goal_id": string | null,"id": string,"notes": string | null,"priority": number,"status": string,"title": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "client_id"?: string | null,"completed_at"?: string | null,"created_at"?: string,"due_on"?: string | null,"due_time"?: string | null,"goal_id"?: string | null,"id"?: string,"notes"?: string | null,"priority"?: number,"status"?: string,"title": string,"updated_at"?: string,"user_id"?: string
                  }
                  Update: {
                    "client_id"?: string | null,"completed_at"?: string | null,"created_at"?: string,"due_on"?: string | null,"due_time"?: string | null,"goal_id"?: string | null,"id"?: string,"notes"?: string | null,"priority"?: number,"status"?: string,"title"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "tasks_goal_id_user_id_fkey"
      columns: ["goal_id","user_id"]
isOneToOne: false
      referencedRelation: "goals"
      referencedColumns: ["id","user_id"]
    },{
      foreignKeyName: "tasks_goal_id_user_id_fkey"
      columns: ["goal_id","user_id"]
isOneToOne: false
      referencedRelation: "v_goals"
      referencedColumns: ["id","user_id"]
    }
                  ]
                },"transactions": {
                  Row: {
                    "amount": number,"category_id": string | null,"client_id": string | null,"created_at": string,"currency": string,"description": string | null,"id": string,"kind": Database["public"]['Enums']["txn_kind"],"occurred_on": string,"subscription_id": string | null,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "amount": number,"category_id"?: string | null,"client_id"?: string | null,"created_at"?: string,"currency"?: string,"description"?: string | null,"id"?: string,"kind": Database["public"]['Enums']["txn_kind"],"occurred_on": string,"subscription_id"?: string | null,"updated_at"?: string,"user_id"?: string
                  }
                  Update: {
                    "amount"?: number,"category_id"?: string | null,"client_id"?: string | null,"created_at"?: string,"currency"?: string,"description"?: string | null,"id"?: string,"kind"?: Database["public"]['Enums']["txn_kind"],"occurred_on"?: string,"subscription_id"?: string | null,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "transactions_category_id_user_id_fkey"
      columns: ["category_id","user_id"]
isOneToOne: false
      referencedRelation: "finance_categories"
      referencedColumns: ["id","user_id"]
    },{
      foreignKeyName: "transactions_subscription_id_user_id_fkey"
      columns: ["subscription_id","user_id"]
isOneToOne: false
      referencedRelation: "subscriptions"
      referencedColumns: ["id","user_id"]
    }
                  ]
                },"user_targets": {
                  Row: {
                    "carbs_g": number | null,"english_minutes_week": number | null,"fat_g": number | null,"kcal": number | null,"monthly_savings": number | null,"protein_g": number | null,"sleep_hours": number | null,"steps": number | null,"target_weight_kg": number | null,"updated_at": string,"user_id": string,"water_ml": number | null,"workouts_per_week": number | null
                  }
                  ComputedFields: never
                  Insert: {
                    "carbs_g"?: number | null,"english_minutes_week"?: number | null,"fat_g"?: number | null,"kcal"?: number | null,"monthly_savings"?: number | null,"protein_g"?: number | null,"sleep_hours"?: number | null,"steps"?: number | null,"target_weight_kg"?: number | null,"updated_at"?: string,"user_id"?: string,"water_ml"?: number | null,"workouts_per_week"?: number | null
                  }
                  Update: {
                    "carbs_g"?: number | null,"english_minutes_week"?: number | null,"fat_g"?: number | null,"kcal"?: number | null,"monthly_savings"?: number | null,"protein_g"?: number | null,"sleep_hours"?: number | null,"steps"?: number | null,"target_weight_kg"?: number | null,"updated_at"?: string,"user_id"?: string,"water_ml"?: number | null,"workouts_per_week"?: number | null
                  }
                  Relationships: [
                    
                  ]
                },"water_logs": {
                  Row: {
                    "amount_ml": number,"client_id": string | null,"created_at": string,"day": string,"id": string,"logged_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "amount_ml": number,"client_id"?: string | null,"created_at"?: string,"day": string,"id"?: string,"logged_at"?: string,"user_id"?: string
                  }
                  Update: {
                    "amount_ml"?: number,"client_id"?: string | null,"created_at"?: string,"day"?: string,"id"?: string,"logged_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"workout_exercises": {
                  Row: {
                    "created_at": string,"exercise_id": string,"id": string,"notes": string | null,"position": number,"rest_seconds": number | null,"target_reps_max": number | null,"target_reps_min": number | null,"target_sets": number | null,"user_id": string,"workout_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"exercise_id": string,"id"?: string,"notes"?: string | null,"position"?: number,"rest_seconds"?: number | null,"target_reps_max"?: number | null,"target_reps_min"?: number | null,"target_sets"?: number | null,"user_id"?: string,"workout_id": string
                  }
                  Update: {
                    "created_at"?: string,"exercise_id"?: string,"id"?: string,"notes"?: string | null,"position"?: number,"rest_seconds"?: number | null,"target_reps_max"?: number | null,"target_reps_min"?: number | null,"target_sets"?: number | null,"user_id"?: string,"workout_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "workout_exercises_exercise_id_fkey"
      columns: ["exercise_id"]
isOneToOne: false
      referencedRelation: "exercises"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "workout_exercises_workout_id_user_id_fkey"
      columns: ["workout_id","user_id"]
isOneToOne: false
      referencedRelation: "workouts"
      referencedColumns: ["id","user_id"]
    }
                  ]
                },"workout_sets": {
                  Row: {
                    "client_id": string | null,"created_at": string,"exercise_id": string,"exercise_order": number,"id": string,"reps": number | null,"rest_seconds": number | null,"rpe": number | null,"set_number": number,"set_type": string,"updated_at": string,"user_id": string,"weight_kg": number | null,"workout_exercise_id": string | null,"workout_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "client_id"?: string | null,"created_at"?: string,"exercise_id": string,"exercise_order"?: number,"id"?: string,"reps"?: number | null,"rest_seconds"?: number | null,"rpe"?: number | null,"set_number": number,"set_type"?: string,"updated_at"?: string,"user_id"?: string,"weight_kg"?: number | null,"workout_exercise_id"?: string | null,"workout_id": string
                  }
                  Update: {
                    "client_id"?: string | null,"created_at"?: string,"exercise_id"?: string,"exercise_order"?: number,"id"?: string,"reps"?: number | null,"rest_seconds"?: number | null,"rpe"?: number | null,"set_number"?: number,"set_type"?: string,"updated_at"?: string,"user_id"?: string,"weight_kg"?: number | null,"workout_exercise_id"?: string | null,"workout_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "workout_sets_exercise_id_fkey"
      columns: ["exercise_id"]
isOneToOne: false
      referencedRelation: "exercises"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "workout_sets_we_fk"
      columns: ["workout_exercise_id","user_id"]
isOneToOne: false
      referencedRelation: "workout_exercises"
      referencedColumns: ["id","user_id"]
    },{
      foreignKeyName: "workout_sets_workout_id_user_id_fkey"
      columns: ["workout_id","user_id"]
isOneToOne: false
      referencedRelation: "workouts"
      referencedColumns: ["id","user_id"]
    }
                  ]
                },"workouts": {
                  Row: {
                    "client_id": string | null,"created_at": string,"duration_min": number | null,"ended_at": string | null,"id": string,"name": string,"notes": string | null,"performed_on": string,"routine_id": string | null,"started_at": string | null,"status": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "client_id"?: string | null,"created_at"?: string,"duration_min"?: number | null,"ended_at"?: string | null,"id"?: string,"name": string,"notes"?: string | null,"performed_on": string,"routine_id"?: string | null,"started_at"?: string | null,"status"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Update: {
                    "client_id"?: string | null,"created_at"?: string,"duration_min"?: number | null,"ended_at"?: string | null,"id"?: string,"name"?: string,"notes"?: string | null,"performed_on"?: string,"routine_id"?: string | null,"started_at"?: string | null,"status"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "workouts_routine_id_user_id_fkey"
      columns: ["routine_id","user_id"]
isOneToOne: false
      referencedRelation: "routines"
      referencedColumns: ["id","user_id"]
    }
                  ]
                }
          }
          Views: {
            "v_biz_daily": {
                  Row: {
                    "ad_spend": number | null,"cogs": number | null,"day": string | null,"fees": number | null,"gross_profit": number | null,"net_profit": number | null,"net_revenue": number | null,"orders": number | null,"other_expenses": number | null,"refunds": number | null,"revenue": number | null,"shipping": number | null,"user_id": string | null
                  }
                  ComputedFields: never
                  Relationships: [
                    
                  ]
                },"v_daily_nutrition": {
                  Row: {
                    "carbs_g": number | null,"day": string,"entries": number | null,"fat_g": number | null,"kcal": number | null,"protein_g": number | null,"user_id": string
                  }
                  ComputedFields: never
                  Relationships: [
                    
                  ]
                },"v_exercise_prs": {
                  Row: {
                    "best_e1rm_kg": number | null,"exercise_id": string,"last_performed_on": string | null,"max_reps": number | null,"max_weight_kg": number | null,"sessions": number | null,"user_id": string
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "workout_sets_exercise_id_fkey"
      columns: ["exercise_id"]
isOneToOne: false
      referencedRelation: "exercises"
      referencedColumns: ["id"]
    }
                  ]
                },"v_exercise_sessions": {
                  Row: {
                    "best_e1rm_kg": number | null,"exercise_id": string,"max_reps": number | null,"performed_on": string,"top_weight_kg": number | null,"user_id": string,"volume_kg": number | null,"work_sets": number | null,"workout_id": string,"workout_name": string
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "workout_sets_exercise_id_fkey"
      columns: ["exercise_id"]
isOneToOne: false
      referencedRelation: "exercises"
      referencedColumns: ["id"]
    }
                  ]
                },"v_finance_monthly": {
                  Row: {
                    "expense": number | null,"income": number | null,"month": string | null,"user_id": string
                  }
                  ComputedFields: never
                  Relationships: [
                    
                  ]
                },"v_goals": {
                  Row: {
                    "area": string,"completed_at": string | null,"created_at": string,"current_value": number,"id": string,"metric": string | null,"period": string,"period_end": string,"period_start": string,"progress": number | null,"status": string,"target_value": number | null,"title": string,"unit": string | null,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                           "area"?: string | null,"completed_at"?: string | null,"created_at"?: string | null,"current_value"?: number | null,"id"?: string | null,"metric"?: string | null,"period"?: string | null,"period_end"?: string | null,"period_start"?: string | null,"progress"?: never,"status"?: string | null,"target_value"?: number | null,"title"?: string | null,"unit"?: string | null,"user_id"?: string | null
                         }
                        Update: {
                           "area"?: string | null,"completed_at"?: string | null,"created_at"?: string | null,"current_value"?: number | null,"id"?: string | null,"metric"?: string | null,"period"?: string | null,"period_end"?: string | null,"period_start"?: string | null,"progress"?: never,"status"?: string | null,"target_value"?: number | null,"title"?: string | null,"unit"?: string | null,"user_id"?: string | null
                         }
                        Relationships: [
                    
                  ]
                },"v_savings_balance": {
                  Row: {
                    "balance": number | null,"goal_id": string,"name": string,"position": number,"slug": string,"target_amount": number | null,"target_date": string | null,"user_id": string
                  }
                  ComputedFields: never
                  Relationships: [
                    
                  ]
                },"v_savings_monthly": {
                  Row: {
                    "goal_id": string,"month": string | null,"net": number | null,"user_id": string
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "savings_movements_goal_id_user_id_fkey"
      columns: ["goal_id","user_id"]
isOneToOne: false
      referencedRelation: "savings_goals"
      referencedColumns: ["id","user_id"]
    },{
      foreignKeyName: "savings_movements_goal_id_user_id_fkey"
      columns: ["goal_id","user_id"]
isOneToOne: false
      referencedRelation: "v_savings_balance"
      referencedColumns: ["goal_id","user_id"]
    }
                  ]
                },"v_weight_weekly": {
                  Row: {
                    "avg_weight_kg": number | null,"user_id": string,"week_start": string | null,"weigh_ins": number | null
                  }
                  ComputedFields: never
                  Relationships: [
                    
                  ]
                }
          }
          Functions: {
            "ai_usage_last_hour":
{ Args: Record<PropertyKey, never>; Returns: number
                           },
"charge_subscription":
{ Args: { "p_client_id": string,"p_day": string,"p_subscription_id": string }; Returns: boolean
                           },
"claim_due_reminders":
{ Args: { "p_now"?: string }; Returns: {
              "body": string,"reminder_id": string,"title": string,"url": string,"user_id": string
            }[]
                           },
"copy_meal":
{ Args: { "p_client_id": string,"p_from_day": string,"p_from_meal": Database["public"]['Enums']["meal_type"],"p_to_day": string,"p_to_meal": Database["public"]['Enums']["meal_type"] }; Returns: number
                           },
"get_overview":
{ Args: { "p_day": string }; Returns: Json
                           },
"get_overview_base":
{ Args: { "p_day": string }; Returns: Json
                           },
"get_period_stats":
{ Args: { "p_from": string,"p_to": string }; Returns: Json
                           },
"goal_progress":
{ Args: { "g": Omit<Database["public"]['Tables']["goals"]['Row'], Database["public"]['Tables']["goals"]['ComputedFields']> }; Returns: number
                           },
"ingest_health":
{ Args: { "p_payload": Json,"p_token": string }; Returns: Json
                           },
"log_saved_meal":
{ Args: { "p_client_id": string,"p_day": string,"p_meal": Database["public"]['Enums']["meal_type"],"p_saved_meal_id": string }; Returns: number
                           },
"norm_text":
{ Args: { "t": string }; Returns: string
                           },
"restore_backup":
{ Args: { "p_data": Json }; Returns: Json
                           },
"save_meal_from_day":
{ Args: { "p_day": string,"p_meal": Database["public"]['Enums']["meal_type"],"p_name": string }; Returns: string
                           },
"search_foods":
{ Args: { "p_limit"?: number,"p_query": string }; Returns: {
              "barcode": string,"brand": string,"carbs_100": number,"fat_100": number,"id": string,"is_favorite": boolean,"kcal_100": number,"name": string,"origin": string,"protein_100": number,"score": number,"source": string,"state": Database["public"]['Enums']["food_state"],"times_used": number,"unit_grams": number,"unit_label": string
            }[]
                           },
"start_workout":
{ Args: { "p_client_id": string,"p_day": string,"p_from_workout_id": string,"p_name": string,"p_routine_id": string }; Returns: string
                           }
          }
          Enums: {
            "data_source": "manual"|"apple_health"|"open_food_facts"|"ai"|"shopify"|"meta_ads"|"tiktok_ads"|"import"|"reference","food_state": "raw"|"cooked"|"na","meal_type": "breakfast"|"lunch"|"snack"|"dinner"|"other","txn_kind": "income"|"expense","unit_system": "metric"|"imperial"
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
  "graphql_public": {
          Enums: {
            
          }
        },"public": {
          Enums: {
            "data_source": ["manual", "apple_health", "open_food_facts", "ai", "shopify", "meta_ads", "tiktok_ads", "import", "reference"],"food_state": ["raw", "cooked", "na"],"meal_type": ["breakfast", "lunch", "snack", "dinner", "other"],"txn_kind": ["income", "expense"],"unit_system": ["metric", "imperial"]
          }
        }
} as const
