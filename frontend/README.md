# Frontend

Server-rendered HTML templates and browser assets live here.

- `templates/` contains Flask/Jinja pages.
- `static/` contains client-side CSS and JavaScript.
- `assets/` contains images and other frontend media.

The backend serves these files from `../frontend`, keeping frontend files out of
the backend folder while preserving the existing Flask behavior.
