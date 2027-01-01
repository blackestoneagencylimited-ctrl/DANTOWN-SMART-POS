BEGIN;

INSERT INTO public.permissions (code, description)
VALUES (
  'suppliers.read',
  'Read supplier profiles and purchase history without access to supplier banking fields'
)
ON CONFLICT (code) DO NOTHING;

INSERT INTO public.role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM public.roles r
CROSS JOIN public.permissions p
WHERE r.code <> 'CUSTOMER'
  AND p.code = 'suppliers.read'
ON CONFLICT (role_id, permission_id) DO NOTHING;

DROP POLICY IF EXISTS "staff read suppliers with suppliers.read" ON public.suppliers;
CREATE POLICY "staff read suppliers with suppliers.read"
  ON public.suppliers
  FOR SELECT
  TO authenticated
  USING (public.has_permission('suppliers.read'));

DROP POLICY IF EXISTS "staff read supplier history with suppliers.read"
  ON public.supplier_purchase_history;
CREATE POLICY "staff read supplier history with suppliers.read"
  ON public.supplier_purchase_history
  FOR SELECT
  TO authenticated
  USING (public.has_permission('suppliers.read'));

DROP POLICY IF EXISTS "staff read supplier history items with suppliers.read"
  ON public.supplier_purchase_history_items;
CREATE POLICY "staff read supplier history items with suppliers.read"
  ON public.supplier_purchase_history_items
  FOR SELECT
  TO authenticated
  USING (
    public.has_permission('suppliers.read')
    AND EXISTS (
      SELECT 1
      FROM public.supplier_purchase_history h
      WHERE h.id = supplier_purchase_history_items.history_id
    )
  );

DROP POLICY IF EXISTS "staff read supplier catalogue with suppliers.read"
  ON public.supplier_product_catalogue;
CREATE POLICY "staff read supplier catalogue with suppliers.read"
  ON public.supplier_product_catalogue
  FOR SELECT
  TO authenticated
  USING (public.has_permission('suppliers.read'));

DROP POLICY IF EXISTS "staff read supplier products with suppliers.read"
  ON public.supplier_products;
CREATE POLICY "staff read supplier products with suppliers.read"
  ON public.supplier_products
  FOR SELECT
  TO authenticated
  USING (public.has_permission('suppliers.read'));

REVOKE SELECT, INSERT, UPDATE
  ON TABLE public.suppliers
  FROM PUBLIC, anon, authenticated;

REVOKE SELECT (bank_name, bank_account_name, bank_account_number, bank_branch)
  ON TABLE public.suppliers
  FROM PUBLIC, anon, authenticated;
REVOKE INSERT (bank_name, bank_account_name, bank_account_number, bank_branch)
  ON TABLE public.suppliers
  FROM PUBLIC, anon, authenticated;
REVOKE UPDATE (bank_name, bank_account_name, bank_account_number, bank_branch)
  ON TABLE public.suppliers
  FROM PUBLIC, anon, authenticated;

GRANT SELECT (
  id, company_name, contact_name, phone, email, address, tax_number,
  payment_terms, status, created_by, created_at, updated_at, whatsapp,
  website, county, city, notes, profile_completion_status, source_aliases
)
  ON TABLE public.suppliers
  TO authenticated;

GRANT INSERT (
  company_name, contact_name, phone, email, address, tax_number,
  payment_terms, whatsapp, website, county, city, notes
)
  ON TABLE public.suppliers
  TO authenticated;

GRANT UPDATE (
  company_name, contact_name, phone, email, address, tax_number,
  payment_terms, status, whatsapp, website, county, city, notes,
  profile_completion_status, source_aliases
)
  ON TABLE public.suppliers
  TO authenticated;

CREATE OR REPLACE FUNCTION public.get_supplier_history_product_labels(
  p_product_ids uuid[]
)
RETURNS TABLE (product_id uuid, product_name text, product_sku text)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $function$
BEGIN
  IF auth.uid() IS NULL
    OR NOT (
      public.has_permission('suppliers.read')
      OR public.has_permission('products.read')
    )
  THEN
    RAISE EXCEPTION 'Not authorized to read supplier history product labels'
      USING ERRCODE = '42501';
  END IF;

  RETURN QUERY
  SELECT p.id, p.name, p.sku
  FROM public.products p
  WHERE p.id = ANY(COALESCE(p_product_ids, ARRAY[]::uuid[]));
END;
$function$;

REVOKE ALL
  ON FUNCTION public.get_supplier_history_product_labels(uuid[])
  FROM PUBLIC, anon;
GRANT EXECUTE
  ON FUNCTION public.get_supplier_history_product_labels(uuid[])
  TO authenticated;

COMMIT;
