import React, { useState } from 'react';
import { RefreshCw, Download, AlertTriangle } from 'lucide-react';
import DataLoader from '../utils/dataLoader';

interface DataRecoveryButtonProps {
  user: any;
  dataType: 'budget' | 'forecast';
  onDataRecovered: (data: any[]) => void;
  className?: string;
}

const DataRecoveryButton: React.FC<DataRecoveryButtonProps> = ({
  user,
  dataType,
  onDataRecovered,
  className = ''
}) => {
  const [isRecovering, setIsRecovering] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  const handleRecover = async () => {
    if (!user) return;

    setIsRecovering(true);
    try {
      const recoveredData = DataLoader.restoreFromBackup(dataType, user);
      
      if (recoveredData.length > 0) {
        onDataRecovered(recoveredData);
        alert(`✅ Successfully recovered ${recoveredData.length} ${dataType} items from backup!`);
      } else {
        alert(`ℹ️ No backup data found for ${dataType}.`);
      }
    } catch (error) {
      console.error('Error recovering data:', error);
      alert(`❌ Failed to recover ${dataType} data. Please try again.`);
    } finally {
      setIsRecovering(false);
      setShowConfirm(false);
    }
  };

  const handleExportBackup = () => {
    if (!user) return;

    try {
      const backupKey = `${dataType}_data_backup_${user.name}`;
      const backup = localStorage.getItem(backupKey);
      
      if (backup) {
        const blob = new Blob([backup], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `${dataType}_backup_${user.name}_${new Date().toISOString().split('T')[0]}.json`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
        
        alert(`✅ ${dataType} backup exported successfully!`);
      } else {
        alert(`ℹ️ No backup data found for ${dataType}.`);
      }
    } catch (error) {
      console.error('Error exporting backup:', error);
      alert(`❌ Failed to export ${dataType} backup.`);
    }
  };

  if (showConfirm) {
    return (
      <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
        <div className="bg-white rounded-lg p-6 max-w-md mx-4">
          <div className="flex items-center gap-3 mb-4">
            <AlertTriangle className="w-6 h-6 text-orange-500" />
            <h3 className="text-lg font-semibold">Confirm Data Recovery</h3>
          </div>
          
          <p className="text-gray-700 mb-6">
            This will restore your {dataType} data from the most recent backup. 
            Any unsaved changes in the current table will be replaced.
          </p>
          
          <div className="flex gap-3 justify-end">
            <button
              onClick={() => setShowConfirm(false)}
              className="px-4 py-2 text-gray-600 border border-gray-300 rounded hover:bg-gray-50"
            >
              Cancel
            </button>
            <button
              onClick={handleRecover}
              disabled={isRecovering}
              className="px-4 py-2 bg-orange-600 text-white rounded hover:bg-orange-700 disabled:opacity-50 flex items-center gap-2"
            >
              {isRecovering ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  Recovering...
                </>
              ) : (
                <>
                  <RefreshCw className="w-4 h-4" />
                  Recover Data
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={`flex items-center gap-2 ${className}`}>
      <button
        onClick={() => setShowConfirm(true)}
        className="bg-orange-600 text-white px-3 py-1 rounded text-sm hover:bg-orange-700 transition-colors flex items-center gap-1"
        title={`Recover ${dataType} data from backup`}
      >
        <RefreshCw className="w-4 h-4" />
        Recover Data
      </button>
      
      <button
        onClick={handleExportBackup}
        className="bg-blue-600 text-white px-3 py-1 rounded text-sm hover:bg-blue-700 transition-colors flex items-center gap-1"
        title={`Export ${dataType} backup`}
      >
        <Download className="w-4 h-4" />
        Export Backup
      </button>
    </div>
  );
};

export default DataRecoveryButton;