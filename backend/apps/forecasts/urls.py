from django.urls import path
from . import api_views

app_name = 'forecasts'

urlpatterns = [
    path('', api_views.get_forecasts, name='forecast-list'),
    path('create/', api_views.create_forecast, name='forecast-create'),
    path('<str:pk>/', api_views.forecast_detail, name='forecast-detail'),
]
