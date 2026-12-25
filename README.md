# University Grade Calculation

A secure web app where students create an account, record their subjects, and see their GWA and what they need to reach a target.

Stack: React and Bootstrap on Vercel, Python Flask on Render, Supabase Postgres for storage, and Gmail SMTP for password recovery codes.

Setup order: run backend/sql/schema.sql in Supabase, deploy backend to Render with the environment variables from backend/.env.example, then deploy frontend to Vercel with VITE_API_URL set as a Config variable.

Admin console: after signing up with your account, run this in the Supabase SQL Editor to grant admin access, then log in again.

update users set role = 'admin' where email = 'your.email@gmail.com';

Run backend/sql/002_admin.sql after schema.sql. It is safe to run on an existing database.
