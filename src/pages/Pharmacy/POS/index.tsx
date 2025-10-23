import { useState, useEffect } from 'react';
import axios from 'axios';
import { Base_url } from '../../../utils/Base_url';
import { toast } from 'react-toastify';
import { useParams, useNavigate } from 'react-router-dom';
import Breadcrumb from '../../../components/Breadcrumbs/Breadcrumb';
import { AsyncPaginate, LoadOptions } from 'react-select-async-paginate';

// Enhanced type definitions
// Custom option types for AsyncPaginate
type PatientOption = {
  label: string;
  value: string;
  patientData: Patient;
};
type DoctorOption = {
  label: string;
  value: string;
  doctorData: User;
};

type Batch = {
  batchNumber: string;
  expiryDate: string;
  purchasePrice: number;
  quantity: number;
  remainingQuantity: number;
};

type PharmItem = {
  _id: string;
  name: string;
  unit: string;
  conversionUnit: number;
  availableQuantity: number;
  costPrice: number;
  unitCost: number; // Add this line to match backend and usage
  retailPrice: number;
  batches: Batch[];
  taxRate: number;
  discountAllowed: boolean;
};

type Patient = {
  _id: string;
  mr: string;
  name: string;
};

type User = {
  _id: string;
  name: string;
  role: string;
};

type PosItem = {
  id: number;
  pharmItemId: string;
  itemName: string;
  unit: string;
  batchNumber: string;
  unitCost: number;
  rate: number;
  quantity: number;
  returnQuantity: number;
  discount: number;
  tax: number;
  netAmount: number;
  totalAmount: number;
  isReturn: boolean;
};

type PaymentMethod = 'Cash' | 'Credit' | 'Card' | 'Bank Transfer' | 'Cheque';

type PaymentInstallment = {
  id: number;
  date: string;
  method: PaymentMethod;
  amount: number;
  reference: string;
};

export default function PharmacyPOS() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [patientInfo, setPatientInfo] = useState<Patient | null>(null);
  const [referDoctor, setReferDoctor] = useState<User | null>(null);
  const [itemsList, setItemsList] = useState<PharmItem[]>([]);
  const [doctorsList, setDoctorsList] = useState<User[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [remarks, setRemarks] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [posItems, setPosItems] = useState<PosItem[]>([
    {
      id: 1,
      pharmItemId: '',
      itemName: '',
      unit: 'pack',
      batchNumber: '',
      unitCost: 0,
      rate: 0,
      quantity: 1,
      returnQuantity: 0,
      discount: 0,
      tax: 0,
      netAmount: 0,
      totalAmount: 0,
      isReturn: false,
    }
  ]);

  const [paymentInstallments, setPaymentInstallments] = useState<PaymentInstallment[]>([
    {
      id: 1,
      date: new Date().toISOString().split('T')[0],
      method: 'Cash',
      amount: 0,
      reference: ''
    }
  ]);

  useEffect(() => {
    const fetchData = async () => {
      try {
        setIsLoading(true);
        
        const [itemsRes, doctorsRes] = await Promise.all([
          axios.get(`${Base_url}/apis/pharmItem/get`),
          axios.get(`${Base_url}/apis/user/get?role=doctor`)
        ]);
        
        setItemsList(itemsRes?.data?.data || []);
        setDoctorsList(doctorsRes?.data?.data || []);
      } catch (error) {
        console.error('Error fetching data:', error);
        toast.error('Failed to load required data. Please try again.');
      } finally {
        setIsLoading(false);
      }
    };
    
    fetchData();
  }, []);

  const loadPatientOptions: LoadOptions<PatientOption, never, { page: number }> = async (
    searchQuery,
    loadedOptions,
    additional
  ) => {
    const page = (additional && (additional as { page?: number }).page) ?? 1;
    try {
      const response = await axios.get(`${Base_url}/apis/patient/get`, {
        params: {
          page,
          limit: 20,
          search: searchQuery || '',
          sort: 'name',
        },
      });
      const { data, totalPages } = response.data;
      return {
        options: data.map((item: Patient) => ({
          label: `${item.name} (MR: ${item.mr})`,
          value: item._id,
          patientData: item,
        })),
        hasMore: page < totalPages,
        additional: { page: page + 1 },
      };
    } catch (error) {
      toast.error('Failed to search patients');
      return { options: [], hasMore: false, additional: { page: 1 } };
    }
  };

  const loadItemOptions = async (searchQuery: string, { page }: { page: number }) => {
    try {
      const response = await axios.get(`${Base_url}/apis/pharmItem/get`, {
        params: { 
          page, 
          limit: 20, 
          search: searchQuery || '',
          sort: 'name'
        }
      });

      const { data, totalPages } = response.data;

      return {
        options: data.map((item: PharmItem) => ({
          label: `${item.name} (${item.availableQuantity} ${item.unit} available) - Rs.${item.retailPrice}`,
          value: item._id,
          itemData: item,
        })),
        hasMore: page < totalPages,
        additional: { page: page + 1 },
      };
    } catch (error) {
      console.error('Error fetching items:', error);
      toast.error('Failed to search items');
      return { options: [], hasMore: false, additional: { page: 1 } };
    }
  };

  const loadDoctorOptions: LoadOptions<DoctorOption, never, { page: number }> = async (
    searchQuery,
    loadedOptions,
    additional
  ) => {
    const page = (additional && (additional as { page?: number }).page) ?? 1;
    try {
      const response = await axios.get(`${Base_url}/apis/user/get`, {
        params: {
          role: 'doctor',
          page,
          limit: 20,
          search: searchQuery || '',
          sort: 'name',
        },
      });
      const { data, totalPages } = response.data;
      return {
        options: data.map((item: User) => ({
          label: item.name,
          value: item._id,
          doctorData: item,
        })),
        hasMore: page < totalPages,
        additional: { page: page + 1 },
      };
    } catch (error) {
      toast.error('Failed to search doctors');
      return { options: [], hasMore: false, additional: { page: 1 } };
    }
  };

  const addPosItem = () => {
    if (posItems.length >= 20) {
      toast.warning('Maximum 20 items allowed per transaction');
      return;
    }
    
    setPosItems([...posItems, {
      id: posItems.length > 0 ? Math.max(...posItems.map(i => i.id)) + 1 : 1,
      pharmItemId: '',
      itemName: '',
      unit: 'pack',
      batchNumber: '',
      unitCost: 0,
      rate: 0,
      quantity: 1,
      returnQuantity: 0,
      discount: 0,
      tax: 0,
      netAmount: 0,
      totalAmount: 0,
      isReturn: false,
    }]);
  };

  const removePosItem = (id: number) => {
    if (posItems.length <= 1) {
      toast.warning('At least one item is required');
      return;
    }
    setPosItems(posItems.filter(item => item.id !== id));
  };

  const updatePosItem = (id: number, field: keyof PosItem, value: any) => {
    const updatedItems = posItems.map(item => {
      if (item.id !== id) return item;

      const updatedItem = { ...item, [field]: value };
      
      if (field === 'pharmItemId') {
        const selectedItem = itemsList.find(i => i._id === value);
        if (selectedItem) {
          updatedItem.itemName = selectedItem.name;
          updatedItem.unit = selectedItem.unit || 'pack';
          updatedItem.rate = selectedItem.retailPrice;
          updatedItem.unitCost = selectedItem.unitCost; // FIX: use unitCost
          updatedItem.tax = selectedItem.taxRate || 0;
          if (selectedItem.batches?.length > 0) {
            updatedItem.batchNumber = selectedItem.batches[0].batchNumber;
            updatedItem.unitCost = selectedItem.batches[0].purchasePrice;
          }
          // Always recalculate amounts after selecting item
          updatedItem.netAmount = updatedItem.rate * updatedItem.quantity;
          const taxAmount = (updatedItem.netAmount * (updatedItem.tax / 100)) || 0;
          updatedItem.totalAmount = updatedItem.netAmount + taxAmount - updatedItem.discount;
        }
      }
      
      if (field === 'batchNumber' && updatedItem.pharmItemId) {
        const selectedItem = itemsList.find(i => i._id === updatedItem.pharmItemId);
        if (selectedItem) {
          const selectedBatch = selectedItem.batches.find(b => b.batchNumber === value);
          if (selectedBatch) {
            updatedItem.unitCost = selectedBatch.purchasePrice;
          }
          // Always recalculate amounts after selecting batch
          updatedItem.netAmount = updatedItem.rate * updatedItem.quantity;
          const taxAmount = (updatedItem.netAmount * (updatedItem.tax / 100)) || 0;
          updatedItem.totalAmount = updatedItem.netAmount + taxAmount - updatedItem.discount;
        }
      }
      
      // Recalculate amounts when relevant fields change
      if (["quantity", "rate", "discount", "unit", "batchNumber", "tax"].includes(field)) {
        updatedItem.netAmount = updatedItem.rate * updatedItem.quantity;
        const taxAmount = (updatedItem.netAmount * (updatedItem.tax / 100)) || 0;
        updatedItem.totalAmount = updatedItem.netAmount + taxAmount - updatedItem.discount;
      }
      
      if (field === 'isReturn') {
        updatedItem.returnQuantity = 0;
      }
      
      return updatedItem;
    });
    
    setPosItems(updatedItems);
  };

  const addPaymentInstallment = () => {
    if (paymentInstallments.length >= 5) {
      toast.warning('Maximum 5 payment installments allowed');
      return;
    }
    
    setPaymentInstallments([...paymentInstallments, {
      id: paymentInstallments.length > 0 ? Math.max(...paymentInstallments.map(p => p.id)) + 1 : 1,
      date: new Date().toISOString().split('T')[0],
      method: 'Cash',
      amount: 0,
      reference: ''
    }]);
  };

  const removePaymentInstallment = (id: number) => {
    if (paymentInstallments.length <= 1) {
      toast.warning('At least one payment is required');
      return;
    }
    setPaymentInstallments(paymentInstallments.filter(item => item.id !== id));
  };

  const updatePaymentInstallment = (id: number, field: keyof PaymentInstallment, value: any) => {
    const updatedPayments = paymentInstallments.map(item => {
      if (item.id === id) {
        return { ...item, [field]: value };
      }
      return item;
    });
    setPaymentInstallments(updatedPayments);
  };

  const calculateSubTotal = () => {
    return posItems.reduce((sum, item) => sum + item.netAmount, 0);
  };

  const calculateTotalDiscount = () => {
    return posItems.reduce((sum, item) => sum + item.discount, 0);
  };

  const calculateTotalTax = () => {
    return posItems.reduce((sum, item) => sum + (item.netAmount * (item.tax / 100)), 0);
  };

  const calculateGrandTotal = () => {
    return calculateSubTotal() + calculateTotalTax() - calculateTotalDiscount();
  };

  const calculateTotalPaid = () => {
    return paymentInstallments.reduce((sum, item) => sum + item.amount, 0);
  };

  const calculateDue = () => {
    return calculateGrandTotal() - calculateTotalPaid();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    
    try {
      if (!patientInfo) {
        toast.error('Please select a patient');
        return;
      }
      
      for (const item of posItems) {
        if (!item.pharmItemId) {
          toast.error(`Please select an item for row ${item.id}`);
          return;
        }
        
        const selectedItem = itemsList.find(i => i._id === item.pharmItemId);
        if (!selectedItem) {
          toast.error(`Selected item not found for row ${item.id}`);
          return;
        }
        
        const conversionUnit = selectedItem.conversionUnit || 1;
        const actualQty = item.quantity;
        
        if (!item.isReturn && selectedItem.availableQuantity < actualQty) {
          toast.error(`Insufficient stock for ${selectedItem.name}. Available: ${selectedItem.availableQuantity}`);
          return;
        }
        
        if (item.isReturn && item.returnQuantity > item.quantity) {
          toast.error(`Return quantity cannot exceed sold quantity for ${selectedItem.name}`);
          return;
        }
      }
      
      const totalPaid = calculateTotalPaid();
      const grandTotal = calculateGrandTotal();
      
      if (totalPaid <= 0) {
        toast.error('At least one payment with positive amount is required');
        return;
      }
      
      if (paymentInstallments.some(p => p.amount <= 0)) {
        toast.error('All payment amounts must be greater than 0');
        return;
      }
      
      const posPayload = {
        patientId: patientInfo._id,
        referId: referDoctor?._id || null,
        totalDiscount: calculateTotalDiscount(),
        totalTax: calculateTotalTax(),
        due: Math.max(0, calculateDue()),
        advance: Math.max(0, -calculateDue()),
        paid: calculateTotalPaid(),
        note: remarks,
        allItem: posItems.map(item => ({
          pharmItemId: item.pharmItemId,
          unit: item.unit,
          batchNumber: item.batchNumber,
          unitCost: item.unitCost,
          rate: item.rate,
          quantity: item.quantity,
          returnQuantity: item.isReturn ? item.returnQuantity : 0,
          discount: item.discount,
          tax: item.tax,
          netAmount: item.netAmount,
          totalAmount: item.totalAmount,
          isReturn: item.isReturn
        })),
        payment: paymentInstallments.map(payment => ({
          method: payment.method,
          payDate: new Date(payment.date).toISOString(),
          paid: payment.amount,
          reference: payment.reference
        }))
      };
      
      const response = await axios.post(`${Base_url}/apis/pharmPos/create`, posPayload);
      
      if (response.data.status === "success") {
        toast.success('POS transaction completed successfully!');
        navigate(`/pharmacy/pos/${response.data.data._id}`);
      } else {
        throw new Error(response.data.message || 'Transaction failed');
      }
    } catch (error) {
      console.error('Error creating POS:', error);
      toast.error(error.response?.data?.message || 'Failed to create POS transaction');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isLoading) {
    return (
      <div className="flex justify-center items-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-blue-500"></div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl">
      <Breadcrumb pageName="Pharmacy Invoice" />
      
      {/* Patient and Doctor Selection */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
        <div className="bg-white p-4 rounded-lg shadow">
          <label className="block text-sm font-medium text-gray-700 mb-1">Patient *</label>
          <AsyncPaginate
            value={patientInfo ? {
              label: `${patientInfo.name} (MR: ${patientInfo.mr})`,
              value: patientInfo._id,
              patientData: patientInfo,
            } : null}
            onChange={(selectedOption: PatientOption | null) => setPatientInfo(selectedOption?.patientData || null)}
            loadOptions={loadPatientOptions}
            getOptionLabel={(option) => option.label}
            getOptionValue={(option) => option.value}
            placeholder="Search patient..."
            additional={{ page: 1 }}
            classNamePrefix="react-select"
            required
          />
        </div>
        
        <div className="bg-white p-4 rounded-lg shadow">
          <label className="block text-sm font-medium text-gray-700 mb-1">Referral Doctor</label>
          <AsyncPaginate
            value={referDoctor ? {
              label: referDoctor.name,
              value: referDoctor._id,
              doctorData: referDoctor,
            } : null}
            onChange={(selectedOption: DoctorOption | null) => setReferDoctor(selectedOption?.doctorData || null)}
            loadOptions={loadDoctorOptions}
            getOptionLabel={(option) => option.label}
            getOptionValue={(option) => option.value}
            placeholder="Search doctor..."
            additional={{ page: 1 }}
            classNamePrefix="react-select"
            isClearable
          />
        </div>
      </div>

      {/* Items Table */}
      <div className="mb-8 bg-white p-4 rounded-lg shadow">
        <div className="flex justify-between items-center mb-4">
          <h2 className="text-xl font-semibold text-gray-700">Items</h2>
          <button
            onClick={addPosItem}
            className="bg-primary text-white px-4 py-2 rounded-md flex items-center"
            disabled={posItems.length >= 20}
          >
            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 mr-1" viewBox="0 0 20 20" fill="currentColor">
              <path fillRule="evenodd" d="M10 5a1 1 0 011 1v3h3a1 1 0 110 2h-3v3a1 1 0 11-2 0v-3H6a1 1 0 110-2h3V6a1 1 0 011-1z" clipRule="evenodd" />
            </svg>
            Add Item
          </button>
        </div>
        
        <div className=" overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-100">
              <tr>
                <th className="px-4 py-3 text-left text-sm font-medium text-gray-500">Item *</th>
                <th className="px-4 py-3 text-left text-sm font-medium text-gray-500">Unit</th>
                <th className="px-4 py-3 text-left text-sm font-medium text-gray-500">Batch</th>
                <th className="px-4 py-3 text-left text-sm font-medium text-gray-500">Cost</th>
                <th className="px-4 py-3 text-left text-sm font-medium text-gray-500">Rate *</th>
                <th className="px-4 py-3 text-left text-sm font-medium text-gray-500">Qty *</th>
                <th className="px-4 py-3 text-left text-sm font-medium text-gray-500">Amount</th>
                <th className="px-4 py-3 text-left text-sm font-medium text-gray-500">Discount</th>
                <th className="px-4 py-3 text-left text-sm font-medium text-gray-500">Tax</th>
                <th className="px-4 py-3 text-left text-sm font-medium text-gray-500">Total</th>
                <th className="px-4 py-3 text-left text-sm font-medium text-gray-500">Profit/Loss</th> {/* NEW COLUMN */}
                <th className="px-4 py-3 text-left text-sm font-medium text-gray-500">Action</th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {posItems.map((item) => (
                <tr key={item.id} className="hover:bg-gray-50">
                  <td className="px-1 py-3 whitespace-nowrap">
                    <AsyncPaginate
                      value={item.pharmItemId ? {
                        label: item.itemName,
                        value: item.pharmItemId
                      } : null}
                      onChange={(selectedOption) => {
                        updatePosItem(item.id, 'pharmItemId', selectedOption?.value || '');
                      }}
                      loadOptions={loadItemOptions as unknown as LoadOptions<any, never, { page: number }>}
                      getOptionLabel={(option) => option.label}
                      getOptionValue={(option) => option.value}
                      placeholder="Select item..."
                      additional={{ page: 1 }}
                      classNamePrefix="react-select"
                      className="w-64"
                      required
                      menuPortalTarget={typeof window !== 'undefined' ? document.body : null}
                      menuPosition="fixed"
                      styles={{ menuPortal: base => ({ ...base, zIndex: 9999 }) }}
                    />
                  </td>
                  <td className="px-1 py-3 whitespace-nowrap">
                    <select
                      className="rounded border-[1.5px] border-stroke bg-transparent py-2 px-1 text-black outline-none transition focus:border-primary"
                      value={item.unit}
                      onChange={(e) => updatePosItem(item.id, 'unit', e.target.value)}
                      disabled={!item.pharmItemId}
                    >
                      <option value="pack">Pack</option>
                      <option value="unit">Unit</option>
                      <option value="tablet">Tablet</option>
                      <option value="capsule">Capsule</option>
                      <option value="ml">ML</option>
                      <option value="g">Gram</option>
                    </select>
                  </td>
                  <td className="px-1 py-3 whitespace-nowrap">
                    <select
                      className="rounded border-[1.5px] border-stroke bg-transparent py-2 px-1 text-black outline-none transition focus:border-primary"
                      value={item.batchNumber}
                      onChange={(e) => updatePosItem(item.id, 'batchNumber', e.target.value)}
                      disabled={!item.pharmItemId || !itemsList.find(i => i._id === item.pharmItemId)?.batches?.length}
                    >
                      <option value="">No Batch</option>
                      {itemsList.find(i => i._id === item.pharmItemId)?.batches?.map(batch => (
                        <option key={batch.batchNumber} value={batch.batchNumber}>
                          {batch.batchNumber} (Exp: {new Date(batch.expiryDate).toLocaleDateString()})
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="px-1 py-3 whitespace-nowrap">
                    <input
                      type="number"
                      className="w-20 rounded border-[1.5px] border-stroke bg-transparent py-2 px-1 text-black outline-none transition focus:border-primary"
                      value={item.unitCost}
                      disabled

                      
                    />
                  </td>
                  <td className="px-1 py-3 whitespace-nowrap">
                    <input
                      type="number"
                      className="w-20 rounded border-[1.5px] border-stroke bg-transparent py-2 px-1 text-black outline-none transition focus:border-primary"
                      value={item.rate}
                      onChange={(e) => updatePosItem(item.id, 'rate', parseFloat(e.target.value))}
                      min="0"
                      step="0.01"
                      required
                    />
                  </td>
                  <td className="px-1 py-3 whitespace-nowrap">
                    <input
                      type="number"
                      className="w-16 rounded border-[1.5px] border-stroke bg-transparent py-2 px-1 text-black outline-none transition focus:border-primary"
                      value={item.quantity}
                      onChange={(e) => updatePosItem(item.id, 'quantity', parseInt(e.target.value))}
                      min="1"
                      disabled={item.isReturn}
                      required
                    />
                    {item.isReturn && (
                      <input
                        type="number"
                        className="w-16 rounded border-[1.5px] border-stroke bg-transparent py-2 px-1 text-black outline-none transition focus:border-primary mt-1"
                        value={item.returnQuantity}
                        onChange={(e) => updatePosItem(item.id, 'returnQuantity', parseInt(e.target.value))}
                        min="0"
                        max={item.quantity}
                        placeholder="Return Qty"
                      />
                    )}
                  </td>
                  <td className="px-1 py-3 whitespace-nowrap">
                    <input
                      type="text"
                      className="w-20 rounded border-[1.5px] border-stroke bg-transparent py-2 px-1 text-black outline-none transition focus:border-primary"
                      value={item.netAmount.toFixed(2)}
                      disabled
                    />
                  </td>
                  <td className="px-1 py-3 whitespace-nowrap">
                    <input
                      type="number"
                      className="w-20 rounded border-[1.5px] border-stroke bg-transparent py-2 px-1 text-black outline-none transition focus:border-primary"
                      value={item.discount}
                      onChange={(e) => updatePosItem(item.id, 'discount', parseFloat(e.target.value))}
                      min="0"
                      max={item.netAmount}
                      step="0.01"
                    />
                  </td>
                  <td className="px-1 py-3 whitespace-nowrap">
                    <input
                      type="number"
                      className="w-16 rounded border-[1.5px] border-stroke bg-transparent py-2 px-1 text-black outline-none transition focus:border-primary"
                      value={item.tax}
                      onChange={(e) => updatePosItem(item.id, 'tax', parseFloat(e.target.value))}
                      min="0"
                      step="0.01"
                    />
                  </td>
                  <td className="px-1 py-3 whitespace-nowrap">
                    <input
                      type="text"
                      className="w-20 rounded border-[1.5px] border-stroke bg-transparent py-2 px-1 text-black outline-none transition focus:border-primary"
                      value={item.totalAmount.toFixed(2)}
                      disabled
                    />
                  </td>
                  <td className="px-1 py-3 whitespace-nowrap">
                    {/* Profit/Loss column */}
                    <input
                      type="text"
                      className="w-20 rounded border-[1.5px] border-stroke bg-transparent py-2 px-1 text-black outline-none transition focus:border-primary"
                      value={((item.rate - item.unitCost) * item.quantity).toFixed(2)}
                      disabled
                    />
                  </td>
                  <td className="px-1 py-3 whitespace-nowrap">
                    <div className="flex items-center space-x-2">
                      <label className="inline-flex items-center">
                        <input
                          type="checkbox"
                          className="rounded border-gray-300 text-primary focus:ring-primary"
                          checked={item.isReturn}
                          onChange={(e) => updatePosItem(item.id, 'isReturn', e.target.checked)}
                        />
                        <span className="ml-2 text-sm">Return</span>
                      </label>
                      <button
                        onClick={() => removePosItem(item.id)}
                        className="text-red-500 hover:text-red-700"
                        title="Remove"
                        disabled={posItems.length <= 1}
                      >
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                          <path fillRule="evenodd" d="M9 2a1 1 0 00-.894.553L7.382 4H4a1 1 0 000 2v10a2 2 0 002 2h8a2 2 0 002-2V6a1 1 0 100-2h-3.382l-.724-1.447A1 1 0 0011 2H9zM7 8a1 1 0 012 0v6a1 1 0 11-2 0V8zm5-1a1 1 0 00-1 1v6a1 1 0 102 0V8a1 1 0 00-1-1z" clipRule="evenodd" />
                        </svg>
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Payments Section */}
      <div className="mb-8 bg-white p-4 rounded-lg shadow">
        <div className="flex justify-between items-center mb-4">
          <h2 className="text-xl font-semibold text-gray-700">Payments</h2>
          <button
            onClick={addPaymentInstallment}
            className="bg-primary text-white px-4 py-2 rounded-md flex items-center"
            disabled={paymentInstallments.length >= 5}
          >
            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 mr-1" viewBox="0 0 20 20" fill="currentColor">
              <path fillRule="evenodd" d="M10 5a1 1 0 011 1v3h3a1 1 0 110 2h-3v3a1 1 0 11-2 0v-3H6a1 1 0 110-2h3V6a1 1 0 011-1z" clipRule="evenodd" />
            </svg>
            Add Payment
          </button>
        </div>
        
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-100">
              <tr>
                <th className="px-4 py-3 text-left text-sm font-medium text-gray-500">Date *</th>
                <th className="px-4 py-3 text-left text-sm font-medium text-gray-500">Method *</th>
                <th className="px-4 py-3 text-left text-sm font-medium text-gray-500">Amount *</th>
                {/* <th className="px-4 py-3 text-left text-sm font-medium text-gray-500">Reference</th> */}
                <th className="px-4 py-3 text-left text-sm font-medium text-gray-500">Action</th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {paymentInstallments.map((item) => (
                <tr key={item.id} className="hover:bg-gray-50">
                  <td className="px-4 py-3 whitespace-nowrap">
                    <input
                      type="date"
                      className="w-full rounded border-[1.5px] border-stroke bg-transparent py-2 px-3 text-black outline-none transition focus:border-primary"
                      value={item.date}
                      onChange={(e) => updatePaymentInstallment(item.id, 'date', e.target.value)}
                      required
                    />
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap">
                    <select
                      className="w-full rounded border-[1.5px] border-stroke bg-transparent py-2 px-3 text-black outline-none transition focus:border-primary"
                      value={item.method}
                      onChange={(e) => updatePaymentInstallment(item.id, 'method', e.target.value as PaymentMethod)}
                      required
                    >
                      <option value="Cash">Cash</option>
                      <option value="Credit">Credit</option>
                      <option value="Card">Card</option>
                      <option value="Bank Transfer">Bank Transfer</option>
                      <option value="Cheque">Cheque</option>
                    </select>
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap">
                    <input
                      type="number"
                      className="w-full rounded border-[1.5px] border-stroke bg-transparent py-2 px-3 text-black outline-none transition focus:border-primary"
                      value={item.amount}
                      onChange={(e) => updatePaymentInstallment(item.id, 'amount', parseFloat(e.target.value))}
                      min="0"
                      step="0.01"
                      required
                    />
                  </td>
                  {/* <td className="px-4 py-3 whitespace-nowrap">
                    <input
                      type="text"
                      className="w-full rounded border-[1.5px] border-stroke bg-transparent py-2 px-3 text-black outline-none transition focus:border-primary"
                      value={item.reference}
                      onChange={(e) => updatePaymentInstallment(item.id, 'reference', e.target.value)}
                      placeholder="Reference #"
                    />
                  </td> */}
                  <td className="px-4 py-3 whitespace-nowrap">
                    <button
                      onClick={() => removePaymentInstallment(item.id)}
                      className="text-red-500 hover:text-red-700"
                      title="Remove"
                      disabled={paymentInstallments.length <= 1}
                    >
                      <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                        <path fillRule="evenodd" d="M9 2a1 1 0 00-.894.553L7.382 4H4a1 1 0 000 2v10a2 2 0 002 2h8a2 2 0 002-2V6a1 1 0 100-2h-3.382l-.724-1.447A1 1 0 0011 2H9zM7 8a1 1 0 012 0v6a1 1 0 11-2 0V8zm5-1a1 1 0 00-1 1v6a1 1 0 102 0V8a1 1 0 00-1-1z" clipRule="evenodd" />
                      </svg>
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Remarks Section */}
      <div className="mb-8 bg-white p-4 rounded-lg shadow">
        <h2 className="text-xl font-semibold mb-2 text-gray-700">Remarks</h2>
        <textarea
          className="w-full rounded border-[1.5px] border-stroke bg-transparent py-3 px-5 text-black outline-none transition focus:border-primary"
          rows={3}
          placeholder="Enter any additional remarks here..."
          value={remarks}
          onChange={(e) => setRemarks(e.target.value)}
        />
      </div>

      {/* Summary Section */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
        <div className="bg-white p-4 rounded-lg shadow">
          <h3 className="text-lg font-semibold mb-4 text-gray-700">Transaction Summary</h3>
          <div className="space-y-2">
            <div className="flex justify-between">
              <span>Sub Total:</span>
              <span className="font-medium">Rs. {calculateSubTotal().toFixed(2)}</span>
            </div>
            <div className="flex justify-between">
              <span>Discount:</span>
              <span className="font-medium text-red-500">- Rs. {calculateTotalDiscount().toFixed(2)}</span>
            </div>
            <div className="flex justify-between">
              <span>Tax:</span>
              <span className="font-medium">Rs. {calculateTotalTax().toFixed(2)}</span>
            </div>
            <div className="border-t pt-2 mt-2 flex justify-between font-bold text-lg">
              <span>Grand Total:</span>
              <span>Rs. {calculateGrandTotal().toFixed(2)}</span>
            </div>
          </div>
        </div>

        <div className="bg-white p-4 rounded-lg shadow">
          <h3 className="text-lg font-semibold mb-4 text-gray-700">Payment Summary</h3>
          <div className="space-y-2">
            <div className="flex justify-between">
              <span>Total Paid:</span>
              <span className="font-medium text-green-500">Rs. {calculateTotalPaid().toFixed(2)}</span>
            </div>
            <div className="flex justify-between">
              <span>Due Amount:</span>
              <span className={`font-medium ${calculateDue() > 0 ? 'text-red-500' : 'text-green-500'}`}>
                Rs. {Math.abs(calculateDue()).toFixed(2)} {calculateDue() < 0 && '(Advance)'}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Submit Buttons */}
      <div className="flex justify-end space-x-4 mb-8">
        <button
          onClick={() => navigate('/pharmacy/pos')}
          className="bg-gray-500 hover:bg-gray-600 text-white px-6 py-2 rounded-md"
          disabled={isSubmitting}
        >
          Cancel
        </button>
        <button
          onClick={handleSubmit}
          className="bg-primary text-white px-6 py-2 rounded-md flex items-center"
          disabled={isSubmitting}
        >
          {isSubmitting ? (
            <>
              <svg className="animate-spin -ml-1 mr-2 h-4 w-4 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
              </svg>
              Processing...
            </>
          ) : (
            <>
              <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 mr-1" viewBox="0 0 20 20" fill="currentColor">
                <path fillRule="evenodd" d="M5 4v3H4a2 2 0 00-2 2v3a2 2 0 002 2h1v2a2 2 0 002 2h6a2 2 0 002-2v-2h1a2 2 0 002-2V9a2 2 0 00-2-2h-1V4a2 2 0 00-2-2H7a2 2 0 00-2 2zm8 0H7v3h6V4zm0 8H7v4h6v-4z" clipRule="evenodd" />
              </svg>
              Complete Transaction
            </>
          )}
        </button>
      </div>
    </div>
  );
}