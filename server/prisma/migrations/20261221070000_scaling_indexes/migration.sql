-- Trigram search indexes need pg_trgm (available on standard PostgreSQL, Amazon RDS, Cloud SQL, Neon, Supabase).
CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- DropIndex
DROP INDEX "payments_status_idx";

-- CreateIndex
CREATE INDEX "audit_logs_action_created_at_idx" ON "audit_logs"("action", "created_at");

-- CreateIndex
CREATE INDEX "notifications_user_id_created_at_idx" ON "notifications"("user_id", "created_at");

-- CreateIndex
CREATE INDEX "orders_seller_id_created_at_idx" ON "orders"("seller_id", "created_at");

-- CreateIndex
CREATE INDEX "payments_status_created_at_idx" ON "payments"("status", "created_at");

-- CreateIndex
CREATE INDEX "products_status_created_at_idx" ON "products"("status", "created_at");

-- CreateIndex
CREATE INDEX "products_status_rating_avg_idx" ON "products"("status", "rating_avg");

-- CreateIndex
CREATE INDEX "products_title_trgm_idx" ON "products" USING GIN ("title" gin_trgm_ops);

-- CreateIndex
CREATE INDEX "seller_profiles_business_name_trgm_idx" ON "seller_profiles" USING GIN ("business_name" gin_trgm_ops);

-- CreateIndex
CREATE INDEX "seller_settlements_status_eligible_at_idx" ON "seller_settlements"("status", "eligible_at");

