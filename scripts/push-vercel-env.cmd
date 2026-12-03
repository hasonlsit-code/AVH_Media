@echo off
rem Day cac bien trong .env.production.local len Vercel (Production + Preview).
rem Chay tu thu muc goc du an:  scripts\push-vercel-env.cmd
setlocal
chcp 65001 >nul
if not exist ".env.production.local" (
  echo Khong tim thay .env.production.local
  exit /b 1
)
for /f "usebackq eol=# tokens=1,* delims==" %%A in (".env.production.local") do (
  for %%E in (production preview) do (
    echo ^> %%A [%%E]
    call npx.cmd --yes vercel@latest env add %%A %%E --value "%%B" --yes --force
  )
)
endlocal
