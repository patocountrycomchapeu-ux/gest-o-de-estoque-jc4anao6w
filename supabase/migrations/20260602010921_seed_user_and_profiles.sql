DO $$
DECLARE
  gerente_perfil_id uuid;
BEGIN
  -- Insert the profiles if they don't exist
  IF NOT EXISTS (SELECT 1 FROM public.perfil_acesso WHERE descricao ILIKE 'Gerente') THEN
    INSERT INTO public.perfil_acesso (descricao) VALUES ('Gerente');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.perfil_acesso WHERE descricao ILIKE 'Supervisor') THEN
    INSERT INTO public.perfil_acesso (descricao) VALUES ('Supervisor');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.perfil_acesso WHERE descricao ILIKE 'Membro Comum') THEN
    INSERT INTO public.perfil_acesso (descricao) VALUES ('Membro Comum');
  END IF;
  
  -- Create seed user
  SELECT id INTO gerente_perfil_id FROM public.perfil_acesso WHERE descricao ILIKE 'Gerente' LIMIT 1;
END $$;

CREATE OR REPLACE FUNCTION public.handle_new_user()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  v_perfil_padrao_id UUID;
BEGIN
  SELECT id INTO v_perfil_padrao_id FROM public.perfil_acesso WHERE descricao ILIKE 'Membro Comum' LIMIT 1;
  IF v_perfil_padrao_id IS NULL THEN
    SELECT id INTO v_perfil_padrao_id FROM public.perfil_acesso WHERE descricao ILIKE 'visualizador' LIMIT 1;
  END IF;

  INSERT INTO public.usuarios (id, email, nome, perfil_acesso_id, status)
  VALUES (
    NEW.id, 
    NEW.email, 
    COALESCE(NEW.raw_user_meta_data->>'full_name', split_part(NEW.email, '@', 1)), 
    v_perfil_padrao_id,
    'ativo'
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$function$;
