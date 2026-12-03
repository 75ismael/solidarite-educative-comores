#!/bin/bash
cd /home/ubuntu/solidarite-educative-comores/backend
case "$1" in
  on)
    ../venv/bin/python manage.py shell -c "from apps.cms.models import SiteStatus; s = SiteStatus.get_solo(); s.maintenance_mode = True; s.save(); print('Mode maintenance ACTIVÉ')"
    ;;
  off)
    ../venv/bin/python manage.py shell -c "from apps.cms.models import SiteStatus; s = SiteStatus.get_solo(); s.maintenance_mode = False; s.save(); print('Site REMIS EN LIGNE')"
    ;;
  status|*)
    ../venv/bin/python manage.py shell -c "from apps.cms.models import SiteStatus; print(SiteStatus.get_solo())"
    ;;
esac
