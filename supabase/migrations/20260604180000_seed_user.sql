DO $$
DECLARE
  v_perfil_gestor_id uuid;
BEGIN
  -- Ensure 'Gestor' profile exists
  SELECT id INTO v_perfil_gestor_id FROM public.perfil_acesso WHERE descricao ILIKE 'gestor' LIMIT 1;
  IF v_perfil_gestor_id IS NULL THEN
    v_perfil_gestor_id := gen_random_uuid();
    INSERT INTO public.perfil_acesso (id, descricao, permissoes)
    VALUES (v_perfil_gestor_id, 'Gestor', '{"all": true}'::jsonb);
  END IF;
END $$;
