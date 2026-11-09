DO $$ DECLARE c text; BEGIN
  FOR c IN SELECT conname FROM pg_constraint WHERE conrelid = 'public.theme_settings'::regclass AND contype = 'c'
           AND pg_get_constraintdef(oid) ILIKE '%art_style%' LOOP
    EXECUTE format('ALTER TABLE public.theme_settings DROP CONSTRAINT %I', c);
  END LOOP;
END $$;
ALTER TABLE public.theme_settings ADD CONSTRAINT theme_art_style_format CHECK (art_style ~ '^[a-z][a-z0-9-]{1,31}$');