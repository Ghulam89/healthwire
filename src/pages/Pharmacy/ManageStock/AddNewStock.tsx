import { useState } from 'react';
import axios from 'axios';
import { Base_url } from '../../../utils/Base_url';
import { toast } from 'react-toastify';
import Breadcrumb from '../../../components/Breadcrumbs/Breadcrumb';

// Stock row type
const defaultRow = {
  pharmItemId: '',
  batchNo: '',
  stock: 0,
  unit: 'pack',
  expiredDate: '',
  pharmSupplierId: '',
  cost: 0,
};

export default function AddNewStock() {
  const [rows, setRows] = useState([{ ...defaultRow }]);
  const [date, setDate] = useState('');
  const [supplierInvoice, setSupplierInvoice] = useState('');
  const [orderNo, setOrderNo] = useState('');
  const [remarks, setRemarks] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // TODO: Fetch items and suppliers for dropdowns
  const [itemsList, setItemsList] = useState<any[]>([]); // Replace any with your type
  const [suppliersList, setSuppliersList] = useState<any[]>([]);

  // Example: fetch items and suppliers on mount
  // useEffect(() => { ... }, []);

  const handleRowChange = (idx: number, field: string, value: any) => {
    const updated = [...rows];
    updated[idx][field] = value;
    setRows(updated);
  };

  const addRow = () => setRows([...rows, { ...defaultRow }]);
  const removeRow = (idx: number) => setRows(rows.filter((_, i) => i !== idx));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      for (const row of rows) {
        await axios.post(`${Base_url}/apis/pharmAddStock`, {
          ...row,
          supplierInvoice,
          orderNo,
          date,
          remarks,
        });
      }
      toast.success('Stock added successfully!');
      setRows([{ ...defaultRow }]);
      setRemarks('');
    } catch (err: any) {
      toast.error('Failed to add stock');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-7xl">
      <Breadcrumb pageName="Add New Stock" />
      <form onSubmit={handleSubmit}>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
          <div className="bg-white p-4 rounded-lg shadow">
            <label className="block text-sm font-medium text-gray-700 mb-1">Date *</label>
            <input type="date" className="w-full border rounded p-2" value={date} onChange={e => setDate(e.target.value)} required />
          </div>
          <div className="bg-white p-4 rounded-lg shadow">
            <label className="block text-sm font-medium text-gray-700 mb-1">Supplier Invoice #</label>
            <input type="text" className="w-full border rounded p-2" value={supplierInvoice} onChange={e => setSupplierInvoice(e.target.value)} />
          </div>
          <div className="bg-white p-4 rounded-lg shadow">
            <label className="block text-sm font-medium text-gray-700 mb-1">Order #</label>
            <input type="text" className="w-full border rounded p-2" value={orderNo} onChange={e => setOrderNo(e.target.value)} />
          </div>
        </div>
        <div className="mb-8 bg-white p-4 rounded-lg shadow">
          <div className="flex justify-between items-center mb-4">
            <h2 className="text-xl font-semibold text-gray-700">Stock Items</h2>
            <button type="button" onClick={addRow} className="bg-primary text-white px-4 py-2 rounded-md flex items-center">
              Add Item
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-100">
                <tr>
                  <th className="px-4 py-3 text-left text-sm font-medium text-gray-500">Item *</th>
                  <th className="px-4 py-3 text-left text-sm font-medium text-gray-500">Batch</th>
                  <th className="px-4 py-3 text-left text-sm font-medium text-gray-500">Expiry</th>
                  <th className="px-4 py-3 text-left text-sm font-medium text-gray-500">Qty *</th>
                  <th className="px-4 py-3 text-left text-sm font-medium text-gray-500">Unit</th>
                  <th className="px-4 py-3 text-left text-sm font-medium text-gray-500">Cost</th>
                  <th className="px-4 py-3 text-left text-sm font-medium text-gray-500">Supplier</th>
                  <th className="px-4 py-3 text-left text-sm font-medium text-gray-500">Action</th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {rows.map((row, idx) => (
                  <tr key={idx} className="hover:bg-gray-50">
                    <td className="px-1 py-3 whitespace-nowrap">
                      {/* Replace with dropdown if you have itemsList */}
                      <input value={row.pharmItemId} onChange={e => handleRowChange(idx, 'pharmItemId', e.target.value)} className="border rounded p-1 w-32" required />
                    </td>
                    <td className="px-1 py-3 whitespace-nowrap">
                      <input value={row.batchNo} onChange={e => handleRowChange(idx, 'batchNo', e.target.value)} className="border rounded p-1 w-24" />
                    </td>
                    <td className="px-1 py-3 whitespace-nowrap">
                      <input type="date" value={row.expiredDate} onChange={e => handleRowChange(idx, 'expiredDate', e.target.value)} className="border rounded p-1 w-32" />
                    </td>
                    <td className="px-1 py-3 whitespace-nowrap">
                      <input type="number" value={row.stock} onChange={e => handleRowChange(idx, 'stock', e.target.value)} className="border rounded p-1 w-16" min="0" required />
                    </td>
                    <td className="px-1 py-3 whitespace-nowrap">
                      <select value={row.unit} onChange={e => handleRowChange(idx, 'unit', e.target.value)} className="border rounded p-1 w-20">
                        <option value="pack">Pack</option>
                        <option value="unit">Unit</option>
                      </select>
                    </td>
                    <td className="px-1 py-3 whitespace-nowrap">
                      <input type="number" value={row.cost} onChange={e => handleRowChange(idx, 'cost', e.target.value)} className="border rounded p-1 w-20" min="0" />
                    </td>
                    <td className="px-1 py-3 whitespace-nowrap">
                      {/* Replace with dropdown if you have suppliersList */}
                      <input value={row.pharmSupplierId} onChange={e => handleRowChange(idx, 'pharmSupplierId', e.target.value)} className="border rounded p-1 w-32" />
                    </td>
                    <td className="px-1 py-3 whitespace-nowrap">
                      <button type="button" onClick={() => removeRow(idx)} className="text-red-500 hover:text-red-700" disabled={rows.length <= 1}>Remove</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
        <div className="mb-8 bg-white p-4 rounded-lg shadow">
          <h2 className="text-xl font-semibold mb-2 text-gray-700">Remarks</h2>
          <textarea className="w-full rounded border-[1.5px] border-stroke bg-transparent py-3 px-5 text-black outline-none transition focus:border-primary" rows={3} placeholder="Enter any additional remarks here..." value={remarks} onChange={e => setRemarks(e.target.value)} />
        </div>
        <div className="flex justify-end space-x-4 mb-8">
          <button type="submit" className="bg-primary text-white px-6 py-2 rounded-md flex items-center" disabled={isSubmitting}>
            {isSubmitting ? 'Processing...' : 'Save'}
          </button>
        </div>
      </form>
    </div>
  );
}