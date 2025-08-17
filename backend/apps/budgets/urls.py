from django.urls import path
from . import api_views

app_name = 'budgets'

# Simple API endpoints that work
urlpatterns = [
    path('', api_views.get_budgets, name='budget-list'),
    path('create/', api_views.create_budget, name='budget-create'),
]
