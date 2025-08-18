import React, { useState, useEffect } from 'react';
import Layout from '../components/Layout';
import { useAuth } from '../contexts/AuthContext';
import { useBudget, YearlyBudgetData } from '../contexts/BudgetContext';
import { useWorkflow } from '../contexts/WorkflowContext';
import { salesBudgetService, SalesBudgetItem as APISalesBudgetItem } from '../services/salesBudgetService';
import { discountService } from '../services/discountService';
import DiscountManagementModal from '../components/DiscountManagementModal';
import {
  TrendingUp,
  Info as InfoIcon,
  Download as DownloadIcon,
  Plus,
  PieChart,
  Truck,
  Save,
  X,
  Calendar,
  Send,
  Package,
  Users,
  AlertTriangle,
  Percent
} from 'lucide-react';
import ExportModal, { ExportConfig } from '../components/ExportModal';
import NewAdditionModal, { NewItemData } from '../components/NewAdditionModal';
import YearlyBudgetModal from '../components/YearlyBudgetModal';
import SalesmanStockManagement from '../components/SalesmanStockManagement';
import ManagerStockManagement from '../components/ManagerStockManagement';
import ManagerDashboard from '../components/ManagerDashboard';
import CustomerForecastModal from '../components/CustomerForecastModal';
import GitDetailsTooltip from '../components/GitDetailsTooltip';
import ViewOnlyMonthlyDistributionModal from '../components/ViewOnlyMonthlyDistributionModal';
import FollowBacksButton from '../components/FollowBacksButton';
import DataPreservationIndicator from '../components/DataPreservationIndicator';
import DataPersistenceStatus from '../components/DataPersistenceStatus';
import DataRecoveryButton from '../components/DataRecoveryButton';
import SetDistributionModal from '../components/SetDistributionModal';
import AdminStockManagement from '../components/AdminStockManagement';
import StockSummaryWidget from '../components/StockSummaryWidget';
import SeasonalDistributionInfo from '../components/SeasonalDistributionInfo';
import DataPersistenceManager, { SavedBudgetData } from '../utils/dataPersistence';
import DataLoader from '../utils/dataLoader';
import { applySeasonalDistribution, convertToMonthlyBudget, SEASONAL_PATTERNS } from '../utils/seasonalDistribution';
import {
  generateAvailableYears,
  getDefaultYearSelection,
  getYearValue as getYearValueUtil,
  setYearValue,
  getCurrentYear
} from '../utils/dynamicYearUtils';

interface MonthlyBudget {
  month: string;
  budgetValue: number;
  actualValue: number;
  rate: number;
  stock: number;
  git: number;
  discount: number;
}

interface SalesBudgetItem {
  id: number;
  selected: boolean;
  customer: string;
  item: string;
  category: string;
  brand: string;
  itemCombined: string;
  yearlyBudgets: { [year: string]: number }; // Dynamic yearly budget data
  yearlyActuals: { [year: string]: number }; // Dynamic yearly actual data
  yearlyValues: { [year: string]: number };  // Dynamic yearly calculated values
  rate: number;
  stock: number;
  git: number;
  discount: number;
  monthlyData: MonthlyBudget[];

  // Legacy fields for backward compatibility
  budget2025?: number;
  actual2025?: number;
  budget2026?: number;
  budgetValue2026?: number;
}

const SalesBudget: React.FC = () => {
  const { user } = useAuth();
  const { addYearlyBudget, yearlyBudgets, error: budgetError } = useBudget();
  const { submitForApproval, getNotificationsForUser } = useWorkflow();
  const [selectedCustomer, setSelectedCustomer] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('');
  const [selectedBrand, setSelectedBrand] = useState('');
  const [selectedItem, setSelectedItem] = useState('');
  
  // Dynamic year handling using centralized utilities
  const availableYears = generateAvailableYears();
  const defaultYears = getDefaultYearSelection();
  const [selectedBaseYear, setSelectedBaseYear] = useState(defaultYears.baseYear);
  const [selectedTargetYear, setSelectedTargetYear] = useState(defaultYears.targetYear);
  const [activeView, setActiveView] = useState<'customer-item' | 'item-wise'>('customer-item');
  const [editingRowId, setEditingRowId] = useState<number | null>(null);
  const [isSubmittingForApproval, setIsSubmittingForApproval] = useState(false);

  // Modal states
  const [isExportModalOpen, setIsExportModalOpen] = useState(false);
  const [isNewAdditionModalOpen, setIsNewAdditionModalOpen] = useState(false);
  const [newAdditionType] = useState<'customer' | 'item'>('item');
  const [isYearlyBudgetModalOpen, setIsYearlyBudgetModalOpen] = useState(false);
  const [isStockManagementModalOpen, setIsStockManagementModalOpen] = useState(false);
  const [selectedStockItem, setSelectedStockItem] = useState<any>(null);
  const [isManagerDashboardOpen, setIsManagerDashboardOpen] = useState(false);
  const [isCustomerForecastModalOpen, setIsCustomerForecastModalOpen] = useState(false);
  const [selectedCustomerForBreakdown, setSelectedCustomerForBreakdown] = useState<string>('');
  const [isViewOnlyModalOpen, setIsViewOnlyModalOpen] = useState(false);
  const [selectedRowForViewOnly, setSelectedRowForViewOnly] = useState<SalesBudgetItem | null>(null);
  const [isSetDistributionModalOpen, setIsSetDistributionModalOpen] = useState(false);
  const [isAdminStockModalOpen, setIsAdminStockModalOpen] = useState(false);
  const [isSeasonalGrowthModalOpen, setIsSeasonalGrowthModalOpen] = useState(false);
  const [isDiscountManagementModalOpen, setIsDiscountManagementModalOpen] = useState(false);

  // Notification state
  const [notification, setNotification] = useState<{message: string, type: 'success' | 'error'} | null>(null);

  // GIT explanation state
  const [showGitExplanation, setShowGitExplanation] = useState(false);

  // Monthly editing state
  const [editingMonthlyData, setEditingMonthlyData] = useState<{[key: number]: MonthlyBudget[]}>({});

  // Data state - only from API
  const [originalTableData, setOriginalTableData] = useState<SalesBudgetItem[]>([]);
  const [tableData, setTableData] = useState<SalesBudgetItem[]>([]);
  const [isLoadingData, setIsLoadingData] = useState(true);
  const [dataError, setDataError] = useState<string | null>(null);

  // Generate all months for the year
  const getAllYearMonths = () => {
    const currentDate = new Date();
    const months = [];

    for (let i = 0; i < 12; i++) {
      const date = new Date(currentDate.getFullYear(), i, 1);
      months.push({
        short: date.toLocaleDateString('en-US', { month: 'short' }),
        full: date.toLocaleDateString('en-US', { month: 'long' }),
        index: i
      });
    }
    return months;
  };

  const months = getAllYearMonths();

  // Load data from backend API only
  const loadBudgetData = async () => {
    try {
      setIsLoadingData(true);
      setDataError(null);

      console.log('📊 Loading budget data from API...');
      const budgets = await salesBudgetService.getAllBudgets();
      console.log('📊 Loaded budgets from backend:', budgets.length, 'items');

      if (budgets.length === 0) {
        console.log('ℹ️ No budget data found in API. Create new items to see them here.');
        setOriginalTableData([]);
        setTableData([]);
        return;
      }

      // Transform backend data to frontend format
      const transformedData: SalesBudgetItem[] = budgets.map((budget, index) => {
        // Create dynamic yearly data structure
        const yearlyBudgets: { [year: string]: number } = {};
        const yearlyActuals: { [year: string]: number } = {};
        const yearlyValues: { [year: string]: number } = {};

        // Populate from backend data
        if (budget.yearly_budgets) {
          Object.assign(yearlyBudgets, budget.yearly_budgets);
        }
        if (budget.yearly_actuals) {
          Object.assign(yearlyActuals, budget.yearly_actuals);
        }
        if (budget.yearly_values) {
          Object.assign(yearlyValues, budget.yearly_values);
        }

        // Legacy compatibility
        if (budget.budget_2025) yearlyBudgets['2025'] = budget.budget_2025;
        if (budget.actual_2025) yearlyActuals['2025'] = budget.actual_2025;
        if (budget.budget_2026) yearlyBudgets['2026'] = budget.budget_2026;

        return {
          id: budget.id || index + 1,
          selected: false,
          customer: budget.customer || 'Unknown Customer',
          item: budget.item || 'Unknown Item',
          category: budget.category || 'General',
          brand: budget.brand || 'Generic',
          itemCombined: `${budget.item || 'Unknown Item'} (${budget.category || 'General'} - ${budget.brand || 'Generic'})`,
          yearlyBudgets,
          yearlyActuals,
          yearlyValues,
          rate: budget.rate || 100,
          stock: budget.stock || 0,
          git: budget.git || 0,
          discount: budget.discount || 0,
          monthlyData: Array.isArray(budget.monthly_data) && budget.monthly_data.length > 0 
            ? budget.monthly_data 
            : months.map(month => ({
                month: month.short,
                budgetValue: 0,
                actualValue: 0,
                rate: budget.rate || 100,
                stock: budget.stock || 0,
                git: budget.git || 0,
                discount: 0
              })),
          // Legacy compatibility
          budget2025: budget.budget_2025 || 0,
          actual2025: budget.actual_2025 || 0,
          budget2026: budget.budget_2026 || 0,
          budgetValue2026: (budget.budget_2026 || 0) * (budget.rate || 1)
        };
      });

      console.log('✅ Transformed API data:', transformedData.length, 'items');
      setOriginalTableData(transformedData);
      setTableData(transformedData);

    } catch (error) {
      console.error('❌ Failed to load budget data from API:', error);
      setDataError('Failed to load budget data from API. Please ensure the backend is running and you are authenticated.');
      setOriginalTableData([]);
      setTableData([]);
    } finally {
      setIsLoadingData(false);
    }
  };

  // Save new item to API
  const saveNewItemToAPI = async (newItem: SalesBudgetItem) => {
    try {
      console.log('💾 Saving new item to API:', newItem);
      const savedItem = await salesBudgetService.createBudget(newItem);
      console.log('✅ Item saved to API successfully:', savedItem);
      
      // Reload data to get the latest from API
      await loadBudgetData();
      
      setNotification({
        message: 'Item saved successfully to database!',
        type: 'success'
      });
      
      return savedItem;
    } catch (error) {
      console.error('❌ Failed to save item to API:', error);
      setNotification({
        message: 'Failed to save item to database. Please try again.',
        type: 'error'
      });
      throw error;
    }
  };

  // Update existing item in API
  const updateItemInAPI = async (item: SalesBudgetItem) => {
    try {
      console.log('🔄 Updating item in API:', item);
      const updatedItem = await salesBudgetService.updateBudget(item.id, item);
      console.log('✅ Item updated in API successfully:', updatedItem);
      
      // Reload data to get the latest from API
      await loadBudgetData();
      
      return updatedItem;
    } catch (error) {
      console.error('❌ Failed to update item in API:', error);
      setNotification({
        message: 'Failed to update item in database. Please try again.',
        type: 'error'
      });
      throw error;
    }
  };

  // Load data on component mount
  useEffect(() => {
    const initializeData = async () => {
      await loadBudgetData();
    };
    
    initializeData();
  }, []);

  // Save budget data to localStorage for BI integration (but don't rely on it for main data)
  useEffect(() => {
    if (tableData.length > 0) {
      localStorage.setItem('salesBudgetData', JSON.stringify(tableData));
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
  const handleNewItemSubmit = async (newItemData: NewItemData) => {
    try {
      // Create new item with proper structure
      const newItem: SalesBudgetItem = {
        id: 0, // Will be assigned by backend
        selected: false,
        customer: newItemData.customer || '',
        item: newItemData.item || '',
        category: newItemData.category || '',
        brand: newItemData.brand || '',
        itemCombined: `${newItemData.item} (${newItemData.category} - ${newItemData.brand})`,
        yearlyBudgets: {},
        yearlyActuals: {},
        yearlyValues: {},
        rate: newItemData.rate || 0,
        stock: newItemData.stock || 0,
        git: 0,
        discount: 0,
        monthlyData: months.map(month => ({
          month: month.short,
          budgetValue: 0,
          actualValue: 0,
          rate: newItemData.rate || 0,
          stock: newItemData.stock || 0,
          git: 0,
          discount: 0
        }))
      };

      // Save to API
      await saveNewItemToAPI(newItem);
      setIsNewAdditionModalOpen(false);
      
    } catch (error) {
      console.error('Failed to add new item:', error);
    }
  };

  // Handle cell edit (save to API)
  const handleCellEdit = async (rowId: number, field: string, value: any) => {
    try {
      const itemIndex = tableData.findIndex(item => item.id === rowId);
      if (itemIndex === -1) return;

      const updatedItem = { ...tableData[itemIndex], [field]: value };
      
      // Update local state immediately for better UX
      const newTableData = [...tableData];
      newTableData[itemIndex] = updatedItem;
      setTableData(newTableData);

      // Save to API
      await updateItemInAPI(updatedItem);
      
    } catch (error) {
      console.error('Failed to update item:', error);
      // Reload data to get the original state back
      await loadBudgetData();
    }
  };

  // Render loading state
  if (isLoadingData) {
    return (
      <Layout>
        <div className="p-6">
          <div className="text-center py-12">
            <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-blue-600 mx-auto"></div>
            <p className="mt-4 text-gray-600">Loading budget data from API...</p>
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
              onClick={loadBudgetData}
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
            <TrendingUp className="w-8 h-8 text-blue-600" />
            <div>
              <h1 className="text-2xl font-bold text-gray-900">Sales Budget</h1>
              <p className="text-gray-600">
                Manage and track sales budget data from API ({filteredData.length} items)
              </p>
            </div>
          </div>
          
          <div className="flex items-center gap-3">
            <button
              onClick={() => setIsNewAdditionModalOpen(true)}
              className="flex items-center gap-2 bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700"
            >
              <Plus className="w-4 h-4" />
              Add New Item
            </button>
            <button
              onClick={() => setIsExportModalOpen(true)}
              className="flex items-center gap-2 bg-green-600 text-white px-4 py-2 rounded-lg hover:bg-green-700"
            >
              <DownloadIcon className="w-4 h-4" />
              Export
            </button>
            <button
              onClick={() => setIsYearlyBudgetModalOpen(true)}
              className="flex items-center gap-2 bg-purple-600 text-white px-4 py-2 rounded-lg hover:bg-purple-700"
            >
              <Calendar className="w-4 h-4" />
              Yearly Budget
            </button>
            <button
              onClick={() => setIsDiscountManagementModalOpen(true)}
              className="flex items-center gap-2 bg-orange-600 text-white px-4 py-2 rounded-lg hover:bg-orange-700"
            >
              <Percent className="w-4 h-4" />
              Discounts
            </button>
            <button
              onClick={() => setIsManagerDashboardOpen(true)}
              className="flex items-center gap-2 bg-indigo-600 text-white px-4 py-2 rounded-lg hover:bg-indigo-700"
            >
              <Users className="w-4 h-4" />
              Manager View
            </button>
            <button
              onClick={loadBudgetData}
              className="flex items-center gap-2 bg-gray-600 text-white px-4 py-2 rounded-lg hover:bg-gray-700"
            >
              <Package className="w-4 h-4" />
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
            <Package className="w-16 h-16 text-gray-400 mx-auto mb-4" />
            <h3 className="text-xl font-semibold text-gray-900 mb-2">No Budget Data</h3>
            <p className="text-gray-600 mb-4">
              {tableData.length === 0 
                ? 'No budget items found. Create your first budget item to get started.'
                : 'No items match your current filters. Try adjusting your filter criteria.'
              }
            </p>
            <button
              onClick={() => setIsNewAdditionModalOpen(true)}
              className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700"
            >
              Add First Item
            </button>
          </div>
        )}

        {/* Budget Table */}
        {filteredData.length > 0 && (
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
                    <th className="text-right p-4 font-semibold text-gray-900">GIT</th>
                    <th className="text-right p-4 font-semibold text-gray-900">Discount</th>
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
                          value={item.rate}
                          onChange={(e) => handleCellEdit(item.id, 'rate', parseFloat(e.target.value) || 0)}
                          className="w-20 text-right border rounded px-2 py-1"
                        />
                      </td>
                      <td className="p-4 text-right text-gray-900">
                        <input
                          type="number"
                          value={item.stock}
                          onChange={(e) => handleCellEdit(item.id, 'stock', parseInt(e.target.value) || 0)}
                          className="w-20 text-right border rounded px-2 py-1"
                        />
                      </td>
                      <td className="p-4 text-right text-gray-900">{item.git}</td>
                      <td className="p-4 text-right text-gray-900">
                        <input
                          type="number"
                          value={item.discount}
                          onChange={(e) => handleCellEdit(item.id, 'discount', parseFloat(e.target.value) || 0)}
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
                            <PieChart className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => {
                              setSelectedStockItem(item);
                              setIsStockManagementModalOpen(true);
                            }}
                            className="text-green-600 hover:text-green-800"
                            title="Stock Management"
                          >
                            <Truck className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => setIsSetDistributionModalOpen(true)}
                            className="text-purple-600 hover:text-purple-800"
                            title="Set Distribution"
                          >
                            <Calendar className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Submission for Approval Button */}
        {filteredData.length > 0 && (
          <div className="mt-6 flex justify-center">
            <button
              onClick={async () => {
                try {
                  setIsSubmittingForApproval(true);
                  await submitForApproval({
                    type: 'sales_budget',
                    data: filteredData,
                    submittedBy: user?.id || 'unknown',
                    submittedAt: new Date().toISOString()
                  });
                  setNotification({
                    message: 'Sales budget submitted for approval successfully!',
                    type: 'success'
                  });
                } catch (error) {
                  setNotification({
                    message: 'Failed to submit for approval. Please try again.',
                    type: 'error'
                  });
                } finally {
                  setIsSubmittingForApproval(false);
                }
              }}
              disabled={isSubmittingForApproval}
              className="flex items-center gap-2 bg-green-600 text-white px-6 py-3 rounded-lg hover:bg-green-700 disabled:bg-gray-400"
            >
              <Send className="w-5 h-5" />
              {isSubmittingForApproval ? 'Submitting...' : 'Submit for Approval'}
            </button>
          </div>
        )}

        {/* Modals */}
        {isExportModalOpen && (
          <ExportModal
            isOpen={isExportModalOpen}
            onClose={() => setIsExportModalOpen(false)}
            data={filteredData}
            filename="sales_budget"
            title="Export Sales Budget"
          />
        )}

        {isYearlyBudgetModalOpen && (
          <YearlyBudgetModal
            isOpen={isYearlyBudgetModalOpen}
            onClose={() => setIsYearlyBudgetModalOpen(false)}
            onSubmit={async (yearlyData) => {
              try {
                await addYearlyBudget(yearlyData);
                setNotification({ message: 'Yearly budget saved successfully!', type: 'success' });
              } catch (error) {
                setNotification({ message: 'Failed to save yearly budget.', type: 'error' });
              }
            }}
          />
        )}

        {isDiscountManagementModalOpen && (
          <DiscountManagementModal
            isOpen={isDiscountManagementModalOpen}
            onClose={() => setIsDiscountManagementModalOpen(false)}
            onSave={async (discounts) => {
              try {
                // Apply discounts to selected items
                const updatedData = filteredData.map(item => ({
                  ...item,
                  discount: discounts[item.id] || item.discount
                }));
                // Save to API
                for (const item of updatedData) {
                  await updateItemInAPI(item);
                }
                setNotification({ message: 'Discounts applied successfully!', type: 'success' });
              } catch (error) {
                setNotification({ message: 'Failed to apply discounts.', type: 'error' });
              }
            }}
            currentDiscounts={filteredData.reduce((acc, item) => {
              acc[item.id] = item.discount || 0;
              return acc;
            }, {} as {[key: number]: number})}
          />
        )}

        {isManagerDashboardOpen && (
          <ManagerDashboard
            isOpen={isManagerDashboardOpen}
            onClose={() => setIsManagerDashboardOpen(false)}
            budgetData={filteredData}
          />
        )}

        {isStockManagementModalOpen && selectedStockItem && (
          user?.role === 'salesman' ? (
            <SalesmanStockManagement
              isOpen={isStockManagementModalOpen}
              onClose={() => {
                setIsStockManagementModalOpen(false);
                setSelectedStockItem(null);
              }}
              itemData={selectedStockItem}
            />
          ) : user?.role === 'manager' ? (
            <ManagerStockManagement
              isOpen={isStockManagementModalOpen}
              onClose={() => {
                setIsStockManagementModalOpen(false);
                setSelectedStockItem(null);
              }}
              itemData={selectedStockItem}
            />
          ) : (
            <AdminStockManagement
              isOpen={isStockManagementModalOpen}
              onClose={() => {
                setIsStockManagementModalOpen(false);
                setSelectedStockItem(null);
              }}
              itemData={selectedStockItem}
            />
          )
        )}

        {isViewOnlyModalOpen && selectedRowForViewOnly && (
          <ViewOnlyMonthlyDistributionModal
            isOpen={isViewOnlyModalOpen}
            onClose={() => setIsViewOnlyModalOpen(false)}
            rowData={selectedRowForViewOnly}
            viewType="sales_budget"
          />
        )}

        {isSetDistributionModalOpen && (
          <SetDistributionModal
            isOpen={isSetDistributionModalOpen}
            onClose={() => setIsSetDistributionModalOpen(false)}
            onSave={async (distributionData) => {
              try {
                // Apply seasonal distribution to items
                const updatedItems = filteredData.map(item => {
                  const newMonthlyData = applySeasonalDistribution(
                    item.yearlyBudgets[selectedTargetYear] || 0,
                    distributionData.pattern,
                    distributionData.growthRate || 0
                  );
                  return { ...item, monthlyData: newMonthlyData };
                });

                // Save updated items
                for (const item of updatedItems) {
                  await updateItemInAPI(item);
                }

                setNotification({ message: 'Distribution applied successfully!', type: 'success' });
              } catch (error) {
                setNotification({ message: 'Failed to apply distribution.', type: 'error' });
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
      </div>
    </Layout>
  );
};

export default SalesBudget;
