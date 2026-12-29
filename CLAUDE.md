# StreamPanel (C-Codes) — notas para Claude

- Stack: React/Vite (Vercel) + Node/Express (Railway) + Supabase (sa-east-1).
- Rendimiento, cuellos de botella, monitor de la base, reinicio automático de Supabase y la sección
  admin «Estado del sistema» (qué se hizo, cómo configurarlo y cómo portarlo a otros proyectos):
  → **docs/RENDIMIENTO-Y-ESTADO-DEL-SISTEMA.md**
- Reglas: cambios quirúrgicos; en la base de datos nada que borre datos; subir a `main` solo si Carlos lo pide explícitamente.
