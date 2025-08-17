from django.urls import path
from . import simple_views

app_name = 'forecasts'

urlpatterns = [
    path('', simple_views.get_forecasts, name='forecast-list'),
    path('create/', simple_views.create_forecast, name='forecast-create'),
]
