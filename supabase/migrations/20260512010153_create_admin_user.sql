DO $$
DECLARE
  v_admin_role_id uuid;
  v_admin_user_id uuid;
  v_skip_admin_user_id uuid;
BEGIN
  -- Ensure Admin role exists
  SELECT id INTO v_admin_role_id FROM public.perfil_acesso WHERE descricao ILIKE 'admin';
  
  IF v_admin_role_id IS NULL THEN
    v_admin_role_id := gen_random_uuid();
    INSERT INTO public.perfil_acesso (id, descricao, permissoes)
    VALUES (v_admin_role_id, 'Admin', '{"all": true}'::jsonb);
  END IF;

  -- Ensure Visualizador role exists for trigger
  IF NOT EXISTS (SELECT 1 FROM public.perfil_acesso WHERE descricao ILIKE 'visualizador') THEN
    INSERT INTO public.perfil_acesso (id, descricao, permissoes)
    VALUES (gen_random_uuid(), 'Visualizador', '{"read": true}'::jsonb);
  END IF;
END $$;
