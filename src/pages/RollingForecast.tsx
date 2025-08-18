import React, { useState, useEffect } from 'react';
import Layout from '../components/Layout';
import { ChevronRight, Eye, CheckCircle, Plus, ChevronUp, ChevronDown, Minus, X, List, UserPlus, Target, Send, Download as DownloadIcon, Package, Calendar, AlertTriangle } from 'lucide-react';
import { Customer } from '../types/forecast';
import { useBudget } from '../contexts/BudgetContext';
import { useAuth } from '../contexts/AuthContext';
import { useWorkflow } from '../contexts/WorkflowContext';
import { rollingForecastService, RollingForecastItem as APIRollingForecastItem } from '../services/rollingForecastService';
import CustomerForecastModal from '../components/CustomerForecastModal';
import GitDetailsTooltip from '../components/GitDetailsTooltip';
import ViewOnlyMonthlyDistributionModal from '../components/ViewOnlyMonthlyDistributionModal';
import NewAdditionModal from '../components/NewAdditionModal';
import FollowBacksButton from '../components/FollowBacksButton';
import SalesmanStockManagement from '../components/SalesmanStockManagement';
import ManagerStockManagement from '../components/ManagerStockManagement';
import ManagerRollingForecastInterface from '../components/ManagerRollingForecastInterface';
import DataPreservationIndicator from '../components/DataPreservationIndicator';
import DataPersistenceStatus from '../components/DataPersistenceStatus';
import DataRecoveryButton from '../components/DataRecoveryButton';
import RollingForecastReport from '../components/RollingForecastReport';
import DataPersistenceManager, { SavedForecastData } from '../utils/dataPersistence';
import DataLoader from '../utils/dataLoader';
import { applySeasonalDistribution, convertToMonthlyBudget } from '../utils/seasonalDistribution';
import SeasonalDistributionInfo from '../components/SeasonalDistributionInfo';
import {
  getCurrentMonth,
  getCurrentYear,
  getShortMonthNames,
  isFutureMonth,
  getFutureMonthsForYear,
  formatDateTimeForDisplay,
  getTimeAgo
} from '../utils/timeUtils';
import {
  generateAvailableYears,
  getDefaultYearSelection,
  getYearValue as getYearValueUtil,
  setYearValue,
  transformLegacyToYearly
} from '../utils/dynamicYearUtils';

const RollingForecast: React.FC = () => {
  const { user } = useAuth();
  const { yearlyBudgets, getBudgetsByCustomer, error: budgetError } = useBudget();
  const { submitForApproval } = useWorkflow();

  // Dynamic year handling using centralized utilities
  const availableYears = generateAvailableYears();
  const defaultYears = getDefaultYearSelection();
  const [selectedBaseYear, setSelectedBaseYear] = useState(defaultYears.baseYear);
  const [selectedTargetYear, setSelectedTargetYear] = useState(defaultYears.targetYear);

  const [selectedCustomer, setSelectedCustomer] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('');
  const [selectedBrand, setSelectedBrand] = useState('');
  const [selectedItem, setSelectedItem] = useState('');
  const [activeView, setActiveView] = useState<'customer-item' | 'item-wise'>('customer-item');
  const [sortField, setSortField] = useState<string>('');
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('asc');
  const [selectAll, setSelectAll] = useState(false);
  const [selectedRows, setSelectedRows] = useState<Set<string>>(new Set());
  const [expandedRows, setExpandedRows] = useState<Set<string>>(new Set());
  const [monthlyForecastData, setMonthlyForecastData] = useState<{[key: string]: {[month: string]: number}}>({});
  const [isNewAdditionModalOpen, setIsNewAdditionModalOpen] = useState(false);
  const [newAdditionType, setNewAdditionType] = useState<'customer' | 'item'>('customer');
  const [isSelectTypeModalOpen, setIsSelectTypeModalOpen] = useState(false);
  const [selectedCustomerOption, setSelectedCustomerOption] = useState<'existing' | 'new'>('existing');
  const [selectedItemOption, setSelectedItemOption] = useState<'existing'>('existing');
  const [newCustomerData, setNewCustomerData] = useState({
    name: '',
    code: '',
    email: '',
    phone: '',
    region: '',
    segment: ''
  });
  const [selectedExistingCustomer, setSelectedExistingCustomer] = useState('');
  const [selectedExistingItem, setSelectedExistingItem] = useState('');
  const [showBudgetData, setShowBudgetData] = useState(true);
  const [isCustomerForecastModalOpen, setIsCustomerForecastModalOpen] = useState(false);
  const [selectedCustomerForBreakdown, setSelectedCustomerForBreakdown] = useState<string>('');
  const [isViewOnlyModalOpen, setIsViewOnlyModalOpen] = useState(false);
  const [selectedRowForViewOnly, setSelectedRowForViewOnly] = useState<any>(null);
  const [isStockManagementModalOpen, setIsStockManagementModalOpen] = useState(false);
  const [showReportView, setShowReportView] = useState(false);
  const [isSeasonalGrowthModalOpen, setIsSeasonalGrowthModalOpen] = useState(false);

  // Use centralized helper function for year value access
  const getYearValue = (item: any, year: string, type: 'budget' | 'actual'): number => {
    return getYearValueUtil(item, year, type);
  };

  // Data state - only from API
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [items, setItems] = useState<any[]>([]);
  const [tableData, setTableData] = useState<any[]>([]);
  const [isLoadingData, setIsLoadingData] = useState(true);
  const [dataError, setDataError] = useState<string | null>(null);

  // Notification state
  const [notification, setNotification] = useState<{message: string, type: 'success' | 'error'} | null>(null);

  // Load forecast data from backend API only
  const loadForecastData = async () => {
    try {
      setIsLoadingData(true);
      setDataError(null);

      console.log('📊 Loading forecast data from API...');
      const forecasts = await rollingForecastService.getAllForecasts();
      console.log('📊 Loaded forecasts from backend:', forecasts.length, 'items');

      if (forecasts.length === 0) {
        console.log('ℹ️ No forecast data found in API. Create new items to see them here.');
        setTableData([]);
        return;
      }

      setTableData(forecasts);

    } catch (error) {
      console.error('❌ Failed to load forecast data from API:', error);
      setDataError('Failed to load forecast data from API. Please ensure the backend is running and you are authenticated.');
      setTableData([]);
    } finally {
      setIsLoadingData(false);
    }
  };

  // Load customers and items from API
  const loadCustomersAndItems = async () => {
    try {
      // Load customers from API
      // Note: You may need to implement these API endpoints
      // For now, we'll extract unique customers and items from forecast data
      if (tableData.length > 0) {
        const uniqueCustomers = [...new Set(tableData.map(item => item.customer))].map((customerName, index) => ({
          id: String(index + 1),
          name: customerName,
          code: `CUST${String(index + 1).padStart(3, '0')}`,
          email: `${customerName.toLowerCase().replace(/\s+/g, '.')}@example.com`,
          phone: '+1-555-0000',
          region: 'Unknown',
          segment: 'Unknown',
          creditLimit: 0,
          currency: 'USD',
          active: true,
          createdAt: new Date().toISOString().split('T')[0],
          lastActivity: new Date().toISOString().split('T')[0],
          channels: ['Direct Sales'],
          seasonality: 'medium',
          tier: 'standard',
          manager: 'Unknown'
        }));

        const uniqueItems = [...new Set(tableData.map(item => item.item))].map((itemName, index) => ({
          id: String(index + 1),
          name: itemName,
          category: tableData.find(t => t.item === itemName)?.category || 'Unknown',
          brand: tableData.find(t => t.item === itemName)?.brand || 'Unknown'
        }));

        setCustomers(uniqueCustomers);
        setItems(uniqueItems);
      }
    } catch (error) {
      console.error('❌ Failed to extract customers and items:', error);
    }
  };

  // Save new forecast item to API
  const saveNewForecastToAPI = async (forecastData: any) => {
    try {
      console.log('💾 Saving new forecast to API:', forecastData);
      const savedForecast = await rollingForecastService.createForecast(forecastData);
      console.log('✅ Forecast saved to API successfully:', savedForecast);
      
      // Reload data to get the latest from API
      await loadForecastData();
      
      setNotification({
        message: 'Forecast saved successfully to database!',
        type: 'success'
      });
      
      return savedForecast;
    } catch (error) {
      console.error('❌ Failed to save forecast to API:', error);
      setNotification({
        message: 'Failed to save forecast to database. Please try again.',
        type: 'error'
      });
      throw error;
    }
  };

  // Update existing forecast in API
  const updateForecastInAPI = async (forecast: any) => {
    try {
      console.log('🔄 Updating forecast in API:', forecast);
      const updatedForecast = await rollingForecastService.updateForecast(forecast.id, forecast);
      console.log('✅ Forecast updated in API successfully:', updatedForecast);
      
      // Reload data to get the latest from API
      await loadForecastData();
      
      return updatedForecast;
    } catch (error) {
      console.error('❌ Failed to update forecast in API:', error);
      setNotification({
        message: 'Failed to update forecast in database. Please try again.',
        type: 'error'
      });
      throw error;
    }
  };

  // Load data on component mount
  useEffect(() => {
    const initializeData = async () => {
      await loadForecastData();
    };
    
    initializeData();
  }, []);

  // Load customers and items when tableData changes
  useEffect(() => {
    if (tableData.length > 0) {
      loadCustomersAndItems();
    }
  }, [tableData]);

  // Clear notification after 5 seconds
  useEffect(() => {
    if (notification) {
      const timer = setTimeout(() => {
        setNotification(null);
      }, 5000);
      return () => clearTimeout(timer);
    }
  }, [notification]);

  // Get unique values for filters (from API data only)
  const getUniqueCustomers = () => {
    return [...new Set(tableData.map(item => item.customer))].filter(Boolean);
  };

  const getUniqueCategories = () => {
    return [...new Set(tableData.map(item => item.category))].filter(Boolean);
  };

  const getUniqueBrands = () => {
    return [...new Set(tableData.map(item => item.brand))].filter(Boolean);
  };

  const getUniqueItems = () => {
    return [...new Set(tableData.map(item => item.item))].filter(Boolean);
  };

  // Filter data based on selections
  const getFilteredData = () => {
    return tableData.filter(item => {
      return (
        (!selectedCustomer || item.customer === selectedCustomer) &&
        (!selectedCategory || item.category === selectedCategory) &&
        (!selectedBrand || item.brand === selectedBrand) &&
        (!selectedItem || item.item === selectedItem)
      );
    });
  };

  const filteredData = getFilteredData();

  // Handle new item addition (save to API)
  const handleNewItemSubmit = async (newItemData: any) => {
    try {
      // Create new forecast item with proper structure
      const newForecast = {
        customer: newItemData.customer || '',
        item: newItemData.item || '',
        category: newItemData.category || '',
        brand: newItemData.brand || '',
        rate: newItemData.rate || 0,
        stock: newItemData.stock || 0,
        monthly_data: [], // Will be populated later
        year: getCurrentYear()
      };

      // Save to API
      await saveNewForecastToAPI(newForecast);
      setIsNewAdditionModalOpen(false);
      
    } catch (error) {
      console.error('Failed to add new forecast item:', error);
    }
  };

  // Handle cell edit (save to API)
  const handleCellEdit = async (itemId: number, field: string, value: any) => {
    try {
      const itemIndex = tableData.findIndex(item => item.id === itemId);
      if (itemIndex === -1) return;

      const updatedItem = { ...tableData[itemIndex], [field]: value };
      
      // Update local state immediately for better UX
      const newTableData = [...tableData];
      newTableData[itemIndex] = updatedItem;
      setTableData(newTableData);

      // Save to API
      await updateForecastInAPI(updatedItem);
      
    } catch (error) {
      console.error('Failed to update forecast item:', error);
      // Reload data to get the original state back
      await loadForecastData();
    }
  };

  // Render loading state
  if (isLoadingData) {
    return (
      <Layout>
        <div className="p-6">
          <div className="text-center py-12">
            <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-blue-600 mx-auto"></div>
            <p className="mt-4 text-gray-600">Loading forecast data from API...</p>
          </div>
        </div>
      </Layout>
    );
  }

  // Render error state
  if (dataError) {
    return (
      <Layout>
        <div className="p-6">
          <div className="text-center py-12">
            <AlertTriangle className="w-16 h-16 text-red-500 mx-auto mb-4" />
            <h3 className="text-xl font-semibold text-gray-900 mb-2">Unable to Load Data</h3>
            <p className="text-gray-600 mb-4">{dataError}</p>
            <button
              onClick={loadForecastData}
              className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700"
            >
              Retry
            </button>
          </div>
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="p-6">
        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-3">
            <Target className="w-8 h-8 text-green-600" />
            <div>
              <h1 className="text-2xl font-bold text-gray-900">Rolling Forecast</h1>
              <p className="text-gray-600">
                Manage and track rolling forecast data from API ({filteredData.length} items)
              </p>
            </div>
          </div>
          
          <div className="flex items-center gap-3">
            <button
              onClick={() => setIsNewAdditionModalOpen(true)}
              className="flex items-center gap-2 bg-green-600 text-white px-4 py-2 rounded-lg hover:bg-green-700"
            >
              <Plus className="w-4 h-4" />
              Add New Forecast
            </button>
            <button
              onClick={() => setShowReportView(!showReportView)}
              className="flex items-center gap-2 bg-purple-600 text-white px-4 py-2 rounded-lg hover:bg-purple-700"
            >
              <List className="w-4 h-4" />
              {showReportView ? 'Table View' : 'Report View'}
            </button>
            <button
              onClick={() => setIsSeasonalGrowthModalOpen(true)}
              className="flex items-center gap-2 bg-orange-600 text-white px-4 py-2 rounded-lg hover:bg-orange-700"
            >
              <Calendar className="w-4 h-4" />
              Seasonal Growth
            </button>
            <button
              onClick={() => setIsStockManagementModalOpen(true)}
              className="flex items-center gap-2 bg-indigo-600 text-white px-4 py-2 rounded-lg hover:bg-indigo-700"
            >
              <Package className="w-4 h-4" />
              Stock Management
            </button>
            <button
              onClick={loadForecastData}
              className="flex items-center gap-2 bg-gray-600 text-white px-4 py-2 rounded-lg hover:bg-gray-700"
            >
              <DownloadIcon className="w-4 h-4" />
              Refresh Data
            </button>
          </div>
        </div>

        {/* Notification */}
        {notification && (
          <div className={`mb-4 p-4 rounded-lg ${
            notification.type === 'success' ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'
          }`}>
            {notification.message}
          </div>
        )}

        {/* Filters */}
        <div className="bg-white rounded-lg shadow-sm border p-4 mb-6">
          <div className="grid grid-cols-4 gap-4">
            <select
              value={selectedCustomer}
              onChange={(e) => setSelectedCustomer(e.target.value)}
              className="border rounded-lg px-3 py-2"
            >
              <option value="">All Customers</option>
              {getUniqueCustomers().map(customer => (
                <option key={customer} value={customer}>{customer}</option>
              ))}
            </select>
            
            <select
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className="border rounded-lg px-3 py-2"
            >
              <option value="">All Categories</option>
              {getUniqueCategories().map(category => (
                <option key={category} value={category}>{category}</option>
              ))}
            </select>
            
            <select
              value={selectedBrand}
              onChange={(e) => setSelectedBrand(e.target.value)}
              className="border rounded-lg px-3 py-2"
            >
              <option value="">All Brands</option>
              {getUniqueBrands().map(brand => (
                <option key={brand} value={brand}>{brand}</option>
              ))}
            </select>
            
            <select
              value={selectedItem}
              onChange={(e) => setSelectedItem(e.target.value)}
              className="border rounded-lg px-3 py-2"
            >
              <option value="">All Items</option>
              {getUniqueItems().map(item => (
                <option key={item} value={item}>{item}</option>
              ))}
            </select>
          </div>
        </div>

        {/* Empty state */}
        {filteredData.length === 0 && (
          <div className="text-center py-12 bg-white rounded-lg border">
            <Target className="w-16 h-16 text-gray-400 mx-auto mb-4" />
            <h3 className="text-xl font-semibold text-gray-900 mb-2">No Forecast Data</h3>
            <p className="text-gray-600 mb-4">
              {tableData.length === 0 
                ? 'No forecast items found. Create your first forecast item to get started.'
                : 'No items match your current filters. Try adjusting your filter criteria.'
              }
            </p>
            <button
              onClick={() => setIsNewAdditionModalOpen(true)}
              className="bg-green-600 text-white px-4 py-2 rounded-lg hover:bg-green-700"
            >
              Add First Forecast
            </button>
          </div>
        )}

        {/* Forecast Content - Table or Report View */}
        {filteredData.length > 0 && (
          showReportView ? (
            <RollingForecastReport
              data={filteredData}
              selectedYear={selectedTargetYear}
              onClose={() => setShowReportView(false)}
            />
          ) : (
            <div className="bg-white rounded-lg shadow-sm border overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="text-left p-4 font-semibold text-gray-900">Customer</th>
                      <th className="text-left p-4 font-semibold text-gray-900">Item</th>
                      <th className="text-left p-4 font-semibold text-gray-900">Category</th>
                      <th className="text-left p-4 font-semibold text-gray-900">Brand</th>
                      <th className="text-right p-4 font-semibold text-gray-900">Rate</th>
                      <th className="text-right p-4 font-semibold text-gray-900">Stock</th>
                      <th className="text-center p-4 font-semibold text-gray-900">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredData.map((item) => (
                      <tr key={item.id} className="border-t hover:bg-gray-50">
                        <td className="p-4 text-gray-900">{item.customer}</td>
                        <td className="p-4 text-gray-900">{item.item}</td>
                        <td className="p-4 text-gray-900">{item.category}</td>
                        <td className="p-4 text-gray-900">{item.brand}</td>
                        <td className="p-4 text-right text-gray-900">
                          <input
                            type="number"
                            value={item.rate || 0}
                            onChange={(e) => handleCellEdit(item.id, 'rate', parseFloat(e.target.value) || 0)}
                            className="w-20 text-right border rounded px-2 py-1"
                          />
                        </td>
                        <td className="p-4 text-right text-gray-900">
                          <input
                            type="number"
                            value={item.stock || 0}
                            onChange={(e) => handleCellEdit(item.id, 'stock', parseInt(e.target.value) || 0)}
                            className="w-20 text-right border rounded px-2 py-1"
                          />
                        </td>
                        <td className="p-4 text-center">
                          <div className="flex items-center justify-center gap-2">
                            <button
                              onClick={() => {
                                setSelectedRowForViewOnly(item);
                                setIsViewOnlyModalOpen(true);
                              }}
                              className="text-blue-600 hover:text-blue-800"
                              title="View Monthly Distribution"
                            >
                              <Eye className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => {
                                setSelectedCustomerForBreakdown(item.customer);
                                setIsCustomerForecastModalOpen(true);
                              }}
                              className="text-green-600 hover:text-green-800"
                              title="Customer Forecast Breakdown"
                            >
                              <UserPlus className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => {
                                // Navigate to detailed forecast editing
                                console.log('Edit forecast for:', item);
                              }}
                              className="text-purple-600 hover:text-purple-800"
                              title="Edit Forecast"
                            >
                              <CheckCircle className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )
        )}

        {/* Submission for Approval Button */}
        {filteredData.length > 0 && !showReportView && (
          <div className="mt-6 flex justify-center">
            <button
              onClick={async () => {
                try {
                  await submitForApproval({
                    type: 'rolling_forecast',
                    data: filteredData,
                    submittedBy: user?.id || 'unknown',
                    submittedAt: new Date().toISOString()
                  });
                  setNotification({
                    message: 'Rolling forecast submitted for approval successfully!',
                    type: 'success'
                  });
                } catch (error) {
                  setNotification({
                    message: 'Failed to submit for approval. Please try again.',
                    type: 'error'
                  });
                }
              }}
              className="flex items-center gap-2 bg-green-600 text-white px-6 py-3 rounded-lg hover:bg-green-700"
            >
              <Send className="w-5 h-5" />
              Submit for Approval
            </button>
          </div>
        )}

        {/* Modals */}
        {isNewAdditionModalOpen && (
          <NewAdditionModal
            isOpen={isNewAdditionModalOpen}
            onClose={() => setIsNewAdditionModalOpen(false)}
            onSubmit={handleNewItemSubmit}
            type={newAdditionType}
            existingCustomers={getUniqueCustomers()}
            existingItems={getUniqueItems()}
          />
        )}

        {isStockManagementModalOpen && (
          user?.role === 'salesman' ? (
            <SalesmanStockManagement
              isOpen={isStockManagementModalOpen}
              onClose={() => setIsStockManagementModalOpen(false)}
              itemData={null}
            />
          ) : user?.role === 'manager' ? (
            <ManagerRollingForecastInterface
              isOpen={isStockManagementModalOpen}
              onClose={() => setIsStockManagementModalOpen(false)}
              forecastData={filteredData}
            />
          ) : (
            <ManagerStockManagement
              isOpen={isStockManagementModalOpen}
              onClose={() => setIsStockManagementModalOpen(false)}
              itemData={null}
            />
          )
        )}

        {isSeasonalGrowthModalOpen && (
          <SeasonalDistributionInfo
            isOpen={isSeasonalGrowthModalOpen}
            onClose={() => setIsSeasonalGrowthModalOpen(false)}
            onApplyDistribution={async (pattern, growthRate) => {
              try {
                const updatedItems = filteredData.map(item => {
                  const baseValue = (item.yearly_budgets && item.yearly_budgets[selectedTargetYear]) || 0;
                  const newMonthlyData = applySeasonalDistribution(baseValue, pattern, growthRate);
                  return { ...item, monthly_data: newMonthlyData };
                });

                // Save updated items
                for (const item of updatedItems) {
                  await updateForecastInAPI(item);
                }

                setNotification({ message: 'Seasonal distribution applied successfully!', type: 'success' });
                setIsSeasonalGrowthModalOpen(false);
              } catch (error) {
                setNotification({ message: 'Failed to apply seasonal distribution.', type: 'error' });
              }
            }}
          />
        )}

        {isCustomerForecastModalOpen && selectedCustomerForBreakdown && (
          <CustomerForecastModal
            isOpen={isCustomerForecastModalOpen}
            onClose={() => {
              setIsCustomerForecastModalOpen(false);
              setSelectedCustomerForBreakdown('');
            }}
            customerName={selectedCustomerForBreakdown}
            forecastData={filteredData.filter(item => item.customer === selectedCustomerForBreakdown)}
          />
        )}

        {isViewOnlyModalOpen && selectedRowForViewOnly && (
          <ViewOnlyMonthlyDistributionModal
            isOpen={isViewOnlyModalOpen}
            onClose={() => setIsViewOnlyModalOpen(false)}
            rowData={selectedRowForViewOnly}
            viewType="rolling_forecast"
          />
        )}
      </div>
    </Layout>
  );
};

export default RollingForecast;
