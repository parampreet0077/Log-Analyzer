# Log Analyzer Platform

Clean monorepo layout:

- `frontend/` - Flask/Jinja templates, client-side CSS/JS, and assets.
- `backend/` - Flask app, API routes, upload runtime directory, and log analyzer module.
- `database/` - reserved for future schemas, migrations, seeds, and database configs.
- `shared/` - shared resources such as example log files.

Start the application:

```powershell
cd backend
pip install -r requirements.txt
python app.py
```

Then open `http://localhost:5000`.
