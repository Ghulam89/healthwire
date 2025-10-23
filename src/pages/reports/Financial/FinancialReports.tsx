import React, { useEffect, useState, useRef } from 'react';
import {
  Table,
  DatePicker,
  Select,
  Input,
  Button,
  message,
  Card,
  Row,
  Col,
  Statistic,
  Spin,
} from 'antd';
import axios from 'axios';
import moment from 'moment';
import {
  RiDeleteBin5Line,
  RiEdit2Fill,
  RiFile2Line,
  RiFileExcel2Line,
  RiPrinterLine,
} from 'react-icons/ri';
import logoDataUrl from '../../../images/logo-icon.png';
import { Base_url } from '../../../utils/Base_url';

import Breadcrumb from '../../../components/Breadcrumbs/Breadcrumb';
import * as XLSX from 'xlsx';
import { useReactToPrint } from 'react-to-print';
import { Link } from 'react-router-dom';
import InvoicePdf from '../InvoicePdf/InvoicePdf';
import { Document, Image, Page, pdf, StyleSheet, Text, View } from '@react-pdf/renderer';

// TypeScript interfaces
interface TransactionItem {
  description: string;
  rate: number;
  quantity: number;
  amount: number;
  discount: number;
  doctorAmount: number;
  hospitalAmount: number;
}

interface Patient {
  _id: string;
  name: string;
  mr: string;
  phone: string;
}

interface Doctor {
  _id: string;
  name: string;
  departmentId: {
    name: string;
  };
}

interface Department {
  _id: string;
  name: string;
}

interface Procedure {
  _id: string;
  name: string;
}

interface Payment {
  method: string;
}

interface RawTransaction {
  _id: string;
  invoiceNo: string;
  createdAt: string;
  patientId: Patient;
  doctorId: Doctor;
  departmentData?: Department;
  item: TransactionItem[];
  subTotalBill: number;
  discountBill: number;
  taxBill: number;
  totalBill: number;
  totalPay: number;
  duePay: number;
  payment: Payment[];
}

interface TransformedTransaction {
  key: string;
  _id: string;
  invoiceNo: string;
  date: string;
  patientId: Patient;
  patientMR: string;
  patientName: string;
  patientPhone: string;
  doctor: string;
  department: string;
  items: string;
  item: TransactionItem[];
  subTotal: number;
  discount: number;
  tax: number;
  total: number;
  paid: number;
  due: number;
  doctorShare: number;
  hospitalShare: number;
  paymentMode: string;
  status: string;
}

interface PaginationState {
  current: number;
  pageSize: number;
  total: number;
  totalPages: number;
}

interface Filters {
  startDate: moment.Moment;
  endDate: moment.Moment;
  department: string;
  paymentMode: string;
  doctor: string;
  procedure: string;
  search: string;
  patientMR: string;
  status: string;
  minAmount: string;
  maxAmount: string;
  dateRange: [moment.Moment, moment.Moment];
}

interface ApiResponse {
  status: string;
  data: RawTransaction[];
  search: string;
  page: number;
  count: number;
  totalPages: number;
  currentPage: number;
  limit: number;
}

const { RangePicker } = DatePicker;
const { Option } = Select;

const FinancialReports = () => {
  const [transactions, setTransactions] = useState<TransformedTransaction[]>([]);
  const [loading, setLoading] = useState(false);
  const [filteredTransactions, setFilteredTransactions] = useState<TransformedTransaction[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [procedures, setProcedures] = useState<Procedure[]>([]);
  const [pagination, setPagination] = useState<PaginationState>({
    current: 1,
    pageSize: 20,
    total: 0,
    totalPages: 0
  });
  const [paymentModes, setPaymentModes] = useState([
    'Cash',
    'Card',
    'Credit',
    'Bank Transfer',
    'Cheque',
    'Insurance',
  ]);
  const tableRef = useRef<HTMLDivElement>(null);

const [filters, setFilters] = useState<Filters>({
    startDate: moment().startOf('month'),
    endDate: moment(),
  department: '',
  paymentMode: '',
  doctor: '',
  procedure: '',
  search:'',
  patientMR: '',
  status: '',
  minAmount: '',
  maxAmount: '',
    dateRange: [moment().startOf('month'), moment()],
  
});

  // Fetch departments
  const fetchDepartments = async () => {
    try {
      const response = await axios.get(`${Base_url}/apis/department/get`);
      setDepartments(response.data.data || []);
    } catch (error) {
      message.error('Failed to fetch departments');
    }
  };

  // Fetch doctors
  const fetchDoctors = async () => {
    try {
      const response = await axios.get(`${Base_url}/apis/user/get?role=doctor`);
      setDoctors(response.data.data || []);
    } catch (error) {
      message.error('Failed to fetch doctors');
    }
  };

  // Fetch procedures
  const fetchProcedures = async () => {
    try {
      const response = await axios.get(`${Base_url}/apis/procedure/get`);
      setProcedures(response.data.data || []);
    } catch (error) {
      message.error('Failed to fetch procedures');
    }
  };
  const fetchTransactions = async (page = 1, pageSize = 20, retryCount = 0) => {
    setLoading(true);
    try {
      // Add validation
      if (filters.minAmount && filters.maxAmount) {
        if (parseFloat(filters.minAmount) > parseFloat(filters.maxAmount)) {
          message.error('Min amount cannot be greater than Max amount');
          setLoading(false);
          return;
        }
      }
  
      // Build query parameters properly
      const queryParams = new URLSearchParams();
      
      if (filters.doctor) queryParams.append('doctorId', filters.doctor);
      if (filters.department) queryParams.append('departmentId', filters.department);
      
      // Handle date filtering - if same date, use exact same time range
      if (filters.startDate && filters.endDate) {
        const startDate = filters.startDate.clone();
        const endDate = filters.endDate.clone();
        
        // If start and end dates are the same day, use exact same time range
        if (startDate.isSame(endDate, 'day')) {
          const sameDayStart = startDate.startOf('day');
          const sameDayEnd = startDate.endOf('day');
          queryParams.append('startDate', sameDayStart.toISOString());
          queryParams.append('endDate', sameDayEnd.toISOString());
          
          // Debug log for same date scenario
          console.log('Same date selected:', {
            date: startDate.format('YYYY-MM-DD'),
            startTime: sameDayStart.format('YYYY-MM-DD HH:mm:ss'),
            endTime: sameDayEnd.format('YYYY-MM-DD HH:mm:ss')
          });
        } else {
          queryParams.append('startDate', startDate.startOf('day').toISOString());
          queryParams.append('endDate', endDate.endOf('day').toISOString());
          
          // Debug log for different dates
          console.log('Different dates selected:', {
            startDate: startDate.format('YYYY-MM-DD'),
            endDate: endDate.format('YYYY-MM-DD')
          });
        }
      }
      
      if (filters.patientMR) queryParams.append('patientMR', filters.patientMR);
      if (filters.status) queryParams.append('status', filters.status);
      if (filters.search) queryParams.append('search', filters.search);

      if (filters.minAmount) queryParams.append('minTotalBill', filters.minAmount);
      if (filters.maxAmount) queryParams.append('maxTotalBill', filters.maxAmount);
      if (filters.procedure) queryParams.append('procedureId', filters.procedure);
      if (filters.paymentMode) queryParams.append('paymentMode', filters.paymentMode);
      
      // Add pagination parameters
      queryParams.append('page', page.toString());
      queryParams.append('limit', pageSize.toString());
  
      // Add debug logs
      console.log('Frontend Filters:', filters);
      console.log('API URL:', `${Base_url}/apis/invoice/get?${queryParams.toString()}`);
  
      const response = await axios.get(
        `${Base_url}/apis/invoice/get?${queryParams.toString()}`,
      );
  
      const data = response?.data?.data || [];
      const paginationData = response?.data || {};
      console.log('API Response Data:', data);
      console.log('Full API Response:', response.data);
      
      // Check if same date was selected and no data found
      if (filters.startDate && filters.endDate && filters.startDate.isSame(filters.endDate, 'day') && data.length === 0) {
        message.info(`No transactions found for ${filters.startDate.format('DD/MM/YYYY')}`);
      }

      // Additional frontend filtering for exact date match when same date is selected
      let filteredData = data;
      let shouldShowNoDataMessage = false;
      
      // Debug: Log the filter dates and data received
      console.log('Filter dates:', {
        startDate: filters.startDate?.format('YYYY-MM-DD'),
        endDate: filters.endDate?.format('YYYY-MM-DD'),
        isSameDay: filters.startDate?.isSame(filters.endDate, 'day')
      });
      console.log('Raw data from API:', data.map(item => ({
        invoiceNo: item.invoiceNo,
        date: item.createdAt,
        formattedDate: moment(item.createdAt).format('YYYY-MM-DD')
      })));
      
      if (filters.startDate && filters.endDate && filters.startDate.isSame(filters.endDate, 'day')) {
        const selectedDate = filters.startDate.format('YYYY-MM-DD');
        filteredData = data.filter((transaction: RawTransaction) => {
          const transactionDate = moment(transaction.createdAt).format('YYYY-MM-DD');
          return transactionDate === selectedDate;
        });
        
        console.log('Filtered data for same day:', filteredData.map(item => ({
          invoiceNo: item.invoiceNo,
          date: item.createdAt,
          formattedDate: moment(item.createdAt).format('YYYY-MM-DD')
        })));
        
        // If no data matches the exact date, show message and set empty data
        if (filteredData.length === 0) {
          shouldShowNoDataMessage = true;
          if (data.length > 0) {
            message.warning(`No transactions found for ${filters.startDate.format('DD/MM/YYYY')}. Backend returned data from other dates.`);
          } else {
            message.info(`No transactions found for ${filters.startDate.format('DD/MM/YYYY')}`);
          }
        }
      } else if (filters.startDate && filters.endDate) {
        // For date ranges, also apply frontend filtering to ensure data is within range
        const startDate = filters.startDate.format('YYYY-MM-DD');
        const endDate = filters.endDate.format('YYYY-MM-DD');
        
        filteredData = data.filter((transaction: RawTransaction) => {
          const transactionDate = moment(transaction.createdAt).format('YYYY-MM-DD');
          return transactionDate >= startDate && transactionDate <= endDate;
        });
        
        console.log('Filtered data for date range:', filteredData.map(item => ({
          invoiceNo: item.invoiceNo,
          date: item.createdAt,
          formattedDate: moment(item.createdAt).format('YYYY-MM-DD')
        })));
        
        // If filtered data is different from original data, show warning
        if (filteredData.length !== data.length) {
          message.warning(`Backend returned ${data.length} records but only ${filteredData.length} are within the selected date range.`);
        }
      }

      const transformedData = filteredData.map((transaction: RawTransaction) => {
        // Add debug log
        console.log('Transaction department data:', {
          doctorDept: transaction.doctorId?.departmentId?.name,
          directDept: transaction.departmentData?.name,
          fullTransaction: transaction
        });
        
        const doctorShare = transaction.item.reduce(
          (sum: number, item: TransactionItem) => sum + (item.doctorAmount || 0),
          0,
        );
        const hospitalShare = transaction.item.reduce(
          (sum: number, item: TransactionItem) => sum + (item.hospitalAmount || 0),
          0,
        );
  
        return {
          key: transaction._id,
          _id: transaction._id,
          invoiceNo: transaction.invoiceNo,
          date: transaction.invoiceDate,
          patientId: transaction.patientId,
          patientMR: transaction.patientId?.mr || 'N/A',
          patientName: transaction.patientId?.name || 'N/A',
          patientPhone: transaction.patientId?.phone || 'N/A',
          doctor: transaction.doctorId?.name || 'N/A',
          department: transaction.doctorId?.departmentId?.name || transaction.departmentData?.name || 'N/A',
          items: transaction.item.map((i) => i.description).join(', '),
          item: transaction.item,
          subTotal: transaction.subTotalBill || 0,
          discount: transaction.discountBill || 0,
          tax: transaction.taxBill || 0,
          total: transaction.totalBill || 0,
          paid: transaction.totalPay || 0,
          due: transaction.duePay || 0,
          doctorShare,
          hospitalShare,
          paymentMode: transaction.payment?.[0]?.method || 'N/A',
          status: transaction.duePay > 0 ? 'Pending' : 'Paid',
        };
      });
  
      setTransactions(transformedData);
      // For server-side pagination, we don't need filteredTransactions
      // as the API already returns the filtered/paginated data
      setFilteredTransactions(transformedData);
      
      // Update pagination state with debug logging
      console.log('Pagination data from API:', paginationData);
      
      // Handle the case where API returns empty data but has pagination info
      const totalCount = paginationData.count || 0;
      const totalPages = paginationData.totalPages || 0;
      const currentPage = paginationData.currentPage || 1;
      const limit = paginationData.limit || 20;
      
      // If we have pagination info but no data, it might be a backend issue
      if (totalCount > 0 && data.length === 0) {
        console.warn('API returned pagination info but no data. This might indicate a backend issue.');
        console.log('Debug info:', {
          totalCount,
          dataLength: data.length,
          currentPage,
          totalPages,
          limit,
          queryParams: queryParams.toString()
        });
        
        // Try to fetch the first page if we're not already on it and haven't retried too many times
        if (currentPage > 1 && retryCount < 2) {
          console.log('Attempting to fetch first page as fallback...');
          message.warning('No data found on current page. Trying first page...');
          // Retry with page 1
          setTimeout(() => {
            fetchTransactions(1, pageSize, retryCount + 1);
          }, 1000);
          return;
        } else if (retryCount >= 2) {
          message.error('Unable to fetch data after multiple attempts. Please refresh the page.');
        } else {
          message.warning('Data not available for the current page. Please try refreshing or contact support.');
        }
      }
      
      const newPagination = {
        current: currentPage,
        pageSize: limit,
        total: shouldShowNoDataMessage ? 0 : totalCount,
        totalPages: shouldShowNoDataMessage ? 0 : totalPages
      };
      console.log('Setting pagination state to:', newPagination);
      setPagination(newPagination);
    } catch (err) {
      message.error('Failed to fetch transactions');
      console.error('Transaction fetch error:', err);
    } finally {
      setLoading(false);
    }
  };
  const handleDelete = (id: string) => {
    axios
      .delete(`${Base_url}/apis/invoice/delete/${id}`)
      .then((res) => {
        message.success('Invoice deleted successfully');
        fetchTransactions(pagination.current, pagination.pageSize, 0);
      })
      .catch((err) => {
        message.error('Failed to delete invoice');
      });
  };
  useEffect(() => {
    fetchDepartments();
    fetchDoctors();
    fetchProcedures();
  }, []);

  useEffect(() => {
    if (departments.length > 0 && doctors.length > 0 && procedures.length > 0) {
      fetchTransactions(1, pagination.pageSize, 0);
      fetchSummaryData(); // Fetch summary data when filters change
    }
  }, [filters, departments, doctors, procedures]);

  // Reset to first page when filters change
  useEffect(() => {
    if (pagination.current !== 1) {
      setPagination(prev => ({ ...prev, current: 1 }));
    }
  }, [filters]);

  // Handle empty data with pagination info
  useEffect(() => {
    if (pagination.total > 0 && filteredTransactions.length === 0 && pagination.current > 1) {
      console.log('Empty data detected on page > 1, resetting to page 1');
      setPagination(prev => ({ ...prev, current: 1 }));
      fetchTransactions(1, pagination.pageSize);
    }
  }, [filteredTransactions.length, pagination.total, pagination.current]);

  // State for summary data
  const [summaryData, setSummaryData] = useState({
    totalRevenue: 0,
    totalTax: 0,
    totalDiscount: 0,
    totalPaid: 0,
    totalDue: 0,
    totalDoctorShare: 0,
    totalHospitalShare: 0,
  });

  // Function to fetch summary data (all transactions without pagination)
  const fetchSummaryData = async () => {
    try {
      // Build query parameters for summary (same filters but no pagination)
      const queryParams = new URLSearchParams();
      
      if (filters.doctor) queryParams.append('doctorId', filters.doctor);
      if (filters.department) queryParams.append('departmentId', filters.department);
      if (filters.startDate) queryParams.append('startDate', filters.startDate.startOf('day').toISOString());
      if (filters.endDate) queryParams.append('endDate', filters.endDate.endOf('day').toISOString());
      if (filters.patientMR) queryParams.append('patientMR', filters.patientMR);
      if (filters.status) queryParams.append('status', filters.status);
      if (filters.search) queryParams.append('search', filters.search);
      if (filters.minAmount) queryParams.append('minTotalBill', filters.minAmount);
      if (filters.maxAmount) queryParams.append('maxTotalBill', filters.maxAmount);
      if (filters.procedure) queryParams.append('procedureId', filters.procedure);
      if (filters.paymentMode) queryParams.append('paymentMode', filters.paymentMode);
      
      // Fetch all data for summary calculation (no pagination)
      const response = await axios.get(
        `${Base_url}/apis/invoice/get?${queryParams.toString()}`,
      );

      const data = response?.data?.data || [];
      
      // Calculate summary from all data
      const summary = {
        totalRevenue: data.reduce((sum: number, t: RawTransaction) => sum + (t.totalBill || 0), 0),
        totalTax: data.reduce((sum: number, t: RawTransaction) => sum + (t.taxBill || 0), 0),
        totalDiscount: data.reduce((sum: number, t: RawTransaction) => sum + (t.discountBill || 0), 0),
        totalPaid: data.reduce((sum: number, t: RawTransaction) => sum + (t.totalPay || 0), 0),
        totalDue: data.reduce((sum: number, t: RawTransaction) => {
          // Calculate due as totalBill - totalPay to ensure accuracy
          const totalBill = t.totalBill || 0;
          const totalPay = t.totalPay || 0;
          const calculatedDue = Math.max(0, totalBill - totalPay); // Ensure due is not negative
          return sum + calculatedDue;
        }, 0),
        totalDoctorShare: data.reduce((sum: number, t: RawTransaction) => {
          const doctorShare = t.item.reduce(
            (itemSum: number, item: TransactionItem) => itemSum + (item.doctorAmount || 0),
            0,
          );
          return sum + doctorShare;
        }, 0),
        totalHospitalShare: data.reduce((sum: number, t: RawTransaction) => {
          const hospitalShare = t.item.reduce(
            (itemSum: number, item: TransactionItem) => itemSum + (item.hospitalAmount || 0),
            0,
          );
          return sum + hospitalShare;
        }, 0),
      };

      setSummaryData(summary);
    } catch (error) {
      console.error('Error fetching summary data:', error);
      // Fallback to current page data if summary fetch fails
    }
  };

  const calculateSummary = () => {
    return {
      ...summaryData,
      transactionCount: pagination.total, // Use total count from pagination
    };
  };

  const summary = calculateSummary();

  // Handle pagination change
  const handleTableChange = (paginationInfo: any) => {
    const { current, pageSize } = paginationInfo;
    console.log('Pagination change requested:', { current, pageSize, currentPagination: pagination });
    
    // Update pagination state first
    setPagination(prev => ({
      ...prev,
      current,
      pageSize
    }));
    
    // Fetch data for the new page
    fetchTransactions(current, pageSize, 0);
  };

 // Then when you want to generate the PDF, use:


 const InvoicePdf = ({ invoice }) => {
  const styles = StyleSheet.create({
    page: {
      padding: 30,
      fontFamily: 'Helvetica',
    },
    header: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      marginBottom: 20,
      alignItems: 'center',
    },
    logo: {
      width: 60,
      height: 100,
    },
    clinicInfo: {
      textAlign: 'center',
      marginBottom: 10,
      flex: 1,
    },
    clinicName: {
      fontSize: 18,
      fontWeight: 'bold',
      marginBottom: 5,
    },
    clinicAddress: {
      fontSize: 10,
      marginBottom: 2,
    },
    invoiceTitle: {
      fontSize: 20,
      fontWeight: 'bold',
      textAlign: 'center',
      marginBottom: 20,
      textDecoration: 'underline',
    },
    divider: {
      borderBottomWidth: 1,
      borderBottomColor: '#000',
      marginBottom: 15,
    },
    patientInfo: {
      marginBottom: 15,
      fontSize: 10,
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 20,
    },
    infoRow: {
      flexDirection: 'row',
      marginBottom: 5,
    },
    infoLabel: {
      fontWeight: 'bold',
      width: 80,
    },
    tableHeader: {
      flexDirection: 'row',
      borderBottomWidth: 1,
      borderBottomColor: '#000',
      paddingBottom: 5,
      marginBottom: 5,
      fontSize: 10,
    },
    tableRow: {
      flexDirection: 'row',
      marginBottom: 5,
      fontSize: 10,
    },
    descriptionColumn: {
      width: '40%',
      paddingRight: 5,
    },
    rateColumn: {
      width: '15%',
      paddingRight: 5,
      textAlign: 'right',
    },
    quantityColumn: {
      width: '10%',
      paddingRight: 5,
      textAlign: 'right',
    },
    amountColumn: {
      width: '15%',
      paddingRight: 5,
      textAlign: 'right',
    },
    discountColumn: {
      width: '15%',
      textAlign: 'right',
    },
    totalsContainer: {
      marginTop: 20,
      alignSelf: 'flex-end',
      width: '40%',
    },
    totalRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      marginBottom: 5,
    },
    grandTotal: {
      borderTopWidth: 1,
      borderTopColor: '#000',
      paddingTop: 5,
      marginTop: 5,
      fontWeight: 'bold',
    },
    notes: {
      fontSize: 9,
      color: '#666',
      marginTop: 30,
      fontStyle: 'italic',
    },
    footer: {
      marginTop: 40,
      fontSize: 9,
      textAlign: 'center',
    },
    signature: {
      marginTop: 40,
      flexDirection: 'row',
      justifyContent: 'flex-end',
    },
  });

  const patient = invoice.patientId || {};
  const doctor = invoice.doctorId || {};
  const items = invoice.item || [];

  console.log(invoice);
  

  return (
    <Document>
      <Page size="A4" style={styles.page}>
        <View style={styles.header}>
          <Image src={logoDataUrl} style={styles.logo} />
          <View style={styles.clinicInfo}>
            <Text style={styles.clinicName}>HOLISTIC CARE CLINIC</Text>
            <Text style={styles.clinicAddress}>188-Y Block Phase III, DHA, Lahore, Punjab, Pakistan</Text>
            <Text style={styles.clinicAddress}>Phone: 0342-4211888 | Email: info@holisticcare.com</Text>
          </View>
        </View>

        <Text style={styles.invoiceTitle}>INVOICE</Text>

        <View style={styles.divider} />

        <View style={styles.patientInfo}>
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Invoice #:</Text>
            <Text>{invoice.invoiceNo || 'N/A'}</Text>
          </View>
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Date:</Text>
            <Text>{moment(invoice.date || invoice.createdAt).format('DD/MM/YYYY h:mm A')}</Text>
          </View>
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Patient:</Text>
            <Text>{patient.name || 'N/A'}</Text>
          </View>
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>MR #:</Text>
            <Text>{patient.mr || 'N/A'}</Text>
          </View>
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Doctor:</Text>
            <Text>{doctor.name || 'N/A'}</Text>
          </View>
        </View>

        <View style={styles.tableHeader}>
          <Text style={styles.descriptionColumn}>Description</Text>
          <Text style={styles.rateColumn}>Rate</Text>
          <Text style={styles.quantityColumn}>Qty</Text>
          <Text style={styles.amountColumn}>Amount</Text>
          <Text style={styles.discountColumn}>Discount</Text>
        </View>

        {items.map((item, index) => (
          <View key={index} style={styles.tableRow}>
            <Text style={styles.descriptionColumn}>{item.description || 'N/A'}</Text>
            <Text style={styles.rateColumn}>{item.rate?.toFixed(2) || '0.00'}</Text>
            <Text style={styles.quantityColumn}>{item.quantity || '0'}</Text>
            <Text style={styles.amountColumn}>{item.amount?.toFixed(2) || '0.00'}</Text>
            <Text style={styles.discountColumn}>{item.discount?.toFixed(2) || '0.00'}</Text>
          </View>
        ))}

        <View style={styles.totalsContainer}>
          <View style={styles.totalRow}>
            <Text style={{fontSize:12}}>Sub Total:</Text>
            <Text style={{fontSize:12}}>Rs. {invoice.subTotal?.toFixed(2) || '0.00'}</Text>
          </View>
          <View style={styles.totalRow}>
            <Text style={{fontSize:12}}>Discount:</Text>
            <Text style={{fontSize:12}}>Rs. {invoice.discountBill?.toFixed(2) || '0.00'}</Text>
          </View>
          <View style={[styles.totalRow, styles.grandTotal]}>
            <Text style={{fontSize:12}}>Grand Total:</Text>
            <Text style={{fontSize:12}}>Rs. {invoice.totalBill?.toFixed(2) || '0.00'}</Text>
          </View>
          <View style={styles.totalRow}>
            <Text style={{fontSize:12}}>Amount Paid:</Text>
            <Text style={{fontSize:12}}>Rs. {invoice.totalPay?.toFixed(2) || '0.00'}</Text>
          </View>
          <View style={[styles.totalRow, {marginTop: 5}]}>
            <Text style={{fontSize:12}}>Balance Due:</Text>
            <Text style={{fontSize:12}}>Rs. {invoice.duePay?.toFixed(2) || '0.00'}</Text>
          </View>
        </View>

        <View style={styles.notes}>
          <Text>* Procedures & Medicines once purchased are non-refundable.</Text>
          <Text>* Purchased Packages Are Valid for 80m (CW).</Text>
        </View>

        <View style={styles.signature}>
          <View>
            <Text>_________________________</Text>
            <Text style={{fontSize:14}}>Authorized Signature</Text>
          </View>
        </View>

        <View style={styles.footer}>
          <Text>Thank you for choosing Holistic Care Clinic</Text>
          <Text>For any queries, please contact: 0342-4211888</Text>
        </View>
      </Page>
    </Document>
  );
};
 


  const handleDateChange = (date, index) => {
  const newDateRange = [...filters.dateRange];
  newDateRange[index] = moment(date);
  setFilters(prev => ({
    ...prev,
    dateRange: newDateRange,
    startDate: newDateRange[0],
    endDate: newDateRange[1]
  }));
};

const generatePdf = async (invoice) => {

  console.log(invoice?.item,'dfdfdfdfdfdfdfdfdfd');
  
  try {
    const completeInvoice = {
      ...invoice,
       patientId: invoice.patientId || {
        mr: invoice.patientMR,
        name: invoice.patientName,
        phone: invoice.patientPhone
      },
      doctorId: invoice.doctorId || {
        name: invoice.doctor,
        departmentId: invoice.departmentId
      },
      subTotalBill: invoice.subTotalBill || invoice.subTotal,
      discountBill: invoice.discountBill || invoice.discount,
      taxBill: invoice.taxBill || invoice.tax,
      totalBill: invoice.totalBill || invoice.total,
      totalPay: invoice.totalPay || invoice.paid,
      duePay: invoice.duePay || invoice.due,
      item: invoice.item,
      payment: invoice.payment || [{ method: invoice.paymentMode }]
    
    };

    // Create a new blob with the PDF
    const blob = await pdf(<InvoicePdf invoice={completeInvoice} />).toBlob();
    
    // Create a URL for the blob
    const pdfUrl = URL.createObjectURL(blob);
    
    // Open the PDF in a new tab
    const newWindow = window.open(pdfUrl, '_blank');
    
    // Ensure the window is not blocked by popup blockers
    if (!newWindow || newWindow.closed || typeof newWindow.closed === 'undefined') {
      // If popup is blocked, offer download instead
      const link = document.createElement('a');
      link.href = pdfUrl;
      link.download = `Invoice_${invoice.invoiceNo || invoice._id.substring(0, 6)}.pdf`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    }
    
    // Clean up the URL after 1 second
    setTimeout(() => {
      URL.revokeObjectURL(pdfUrl);
    }, 1000);
  } catch (error) { 
    message.error('Failed to generate PDF');
    console.error('PDF generation error:', error);
  }
};

  const columns = [
    {
      title: 'INVOICE #',
      dataIndex: 'invoiceNo',
      key: 'invoiceNo',
      width: 120,
      fixed: 'left',
    },
    {
      title: 'DATE',
      dataIndex: 'date',
      key: 'date',
      render: (date) => moment(date).utc().format('DD/MM/YYYY HH:mm'),
          exportRender: (record) => moment(record.date).format('DD/MM/YYYY HH:mm'),

      width: 150,
    },
    {
      title: 'MR#',
      dataIndex: 'patientMR',
      key: 'patientMR',
      width: 100,
    },
    
    {
      title: 'PATIENT NAME',
      dataIndex: 'patientName',
      key: 'patientName',
      width: 150,
      render: (text, record) => {
        return (
          <Link to={`/details-patients/${record.patientId?._id}`}>
            {text}
          </Link>
        );
      },
    },
    {
      title: 'PHONE',
      dataIndex: 'patientPhone',
      key: 'patientPhone',
      width: 120,
    },
    {
      title: 'DOCTOR',
      dataIndex: 'doctor',
      key: 'doctor',
      width: 150,
    },
    {
      title: 'DEPARTMENT',
      dataIndex: 'department',
      key: 'department',
      width: 150,
    },
    {
      title: 'ITEMS',
      dataIndex: 'items',
      key: 'items',
      ellipsis: true,
      width: 200,
    },
    {
      title: 'SUBTOTAL',
      dataIndex: 'subTotal',
      key: 'subTotal',
      width: 100,
      render: (value) => value.toLocaleString(),
    },
    {
      title: 'DISCOUNT',
      dataIndex: 'discount',
      key: 'discount',
      width: 100,
      render: (value) => value.toLocaleString(),
    },
    {
      title: 'TAX',
      dataIndex: 'tax',
      key: 'tax',
      width: 100,
      render: (value) => value.toLocaleString(),
    },
    {
      title: 'TOTAL',
      dataIndex: 'total',
      key: 'total',
      width: 100,
      render: (value) => value.toLocaleString(),
    },
    {
      title: 'PAID',
      dataIndex: 'paid',
      key: 'paid',
      width: 100,
      render: (value) => value.toLocaleString(),
    },
    {
      title: 'DUE',
      dataIndex: 'due',
      key: 'due',
      width: 100,
      render: (value) => value.toLocaleString(),
    },
    {
      title: 'DOCTOR SHARE',
      dataIndex: 'doctorShare',
      key: 'doctorShare',
      width: 120,
      render: (value) => value.toLocaleString(),
    },
    {
      title: 'HOSPITAL SHARE',
      dataIndex: 'hospitalShare',
      key: 'hospitalShare',
      width: 120,
      render: (value) => value.toLocaleString(),
    },
    {
      title: 'PAYMENT MODE',
      dataIndex: 'paymentMode',
      key: 'paymentMode',
      width: 120,
    },
     {
  title: 'Status',
  dataIndex: 'status',
  key: 'status',
  render: (_, record) => {
    // Calculate status based on duePay and totalPay
    const status = record.paid >= record.total ? 'Paid' : 'Pending';
    return (
      <span 
        style={{
          color: status === 'Paid' ? '#52c41a' : '#f5222d',
          backgroundColor: status === 'Paid' ? '#f6ffed' : '#fff1f0',
          padding: '4px 8px',
          borderRadius: '4px',
          display: 'inline-block',
          border: `1px solid ${status === 'Paid' ? '#b7eb8f' : '#ffa39e'}`
        }}
      >
        {status}
      </span>
    );
  },
  width: 120,
},
    {
  title: 'Action',
  key: 'action',
  fixed: 'right',
  render: (_, record) => (
    <div className='flex items-center gap-2'>
      <RiFile2Line
        className="text-red-500 text-xl cursor-pointer" 
        onClick={() => generatePdf(record)} 
      />
    
      <Link to={`/invoice/edit/${record._id}/${record.patientId?._id}`}>              
        <RiEdit2Fill
          className='text-primary' 
          size={20} 
          style={{ cursor: 'pointer' }}
        />
      </Link>
             
      <RiDeleteBin5Line
        color='red' 
        size={20} 
        onClick={() => handleDelete(record._id)} 
        style={{ cursor: 'pointer' }}
      />
    </div>
  ),
  width: 120,
}
  ];

  return (
    <>
      <div className="">
        <Breadcrumb pageName="Financial Report" />
        <div className="rounded-sm border border-stroke bg-white px-5 pt-6 pb-2.5 shadow-default sm:px-7.5 xl:pb-1">
          <Spin spinning={loading}>
            <div className="mb-5">
              <div className="flex justify-between items-center mb-4">
                <h1 className="text-xl font-semibold text-black">
                  Financial Report
                </h1>

                
                <div className="flex gap-2">
          <Button
  type="default"
  icon={<RiFileExcel2Line />}
  onClick={() => {
    // Prepare data for export with proper formatting
    const exportData = filteredTransactions.map(transaction => {
      // Create a base object with all the data
      const formattedTransaction = {
        'INVOICE #': transaction.invoiceNo,
        'DATE': moment(transaction.date).format('DD/MM/YYYY HH:mm'),
        'MR#': transaction.patientMR,
        'PATIENT NAME': transaction.patientName,
        'PHONE': transaction.patientPhone,
        'DOCTOR': transaction.doctor,
        'DEPARTMENT': transaction.department,
        'ITEMS': transaction.items,
        'SUBTOTAL': transaction.subTotal.toLocaleString(),
        'DISCOUNT': transaction.discount.toLocaleString(),
        'TAX': transaction.tax.toLocaleString(),
        'TOTAL': transaction.total.toLocaleString(),
        'PAID': transaction.paid.toLocaleString(),
        'DUE': transaction.due.toLocaleString(),
        'DOCTOR SHARE': transaction.doctorShare.toLocaleString(),
        'HOSPITAL SHARE': transaction.hospitalShare.toLocaleString(),
        'PAYMENT MODE': transaction.paymentMode || 'N/A', // Ensure this is included
        'Status': transaction.paid >= transaction.total ? 'Paid' : 'Pending'
      };
      
      return formattedTransaction;
    });

    const ws = XLSX.utils.json_to_sheet(exportData);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(
      wb,
      ws,
      'Financial Transactions'
    );
    
    // Set column widths
    const wscols = columns.map(col => ({ width: col.width / 5 || 20 }));
    ws['!cols'] = wscols;

    XLSX.writeFile(
      wb,
      `Financial_Report_${moment().format('YYYYMMDD_HHmmss')}.xlsx`
    );
  }}
  className="flex items-center"
>
  Export Excel
</Button>
                  <Button
                    type="default"
                    icon={<RiPrinterLine />}
                    onClick={useReactToPrint({
                      content: () => tableRef.current,
                      pageStyle: `
                        @page { size: auto; margin: 10mm; }
                        @media print {
                          body { -webkit-print-color-adjust: exact; }
                          table { width: 100%; border-collapse: collapse; }
                          th { background-color: #f0f0f0 !important; }
                          td, th { border: 1px solid #ddd; padding: 8px; }
                        }
                      `,
                      documentTitle: `Financial_Report_${moment().format(
                        'YYYYMMDD_HHmmss',
                      )}`,
                    })}
                    className="flex items-center"
                  >
                    Print
                  </Button>
                  <Button
                    type="default"
                    onClick={() => {
                      console.log('Debug Info:', {
                        pagination,
                        transactionsCount: transactions.length,
                        filteredTransactionsCount: filteredTransactions.length,
                        filters,
                        loading
                      });
                      message.info('Check console for debug info');
                    }}
                    className="flex items-center"
                  >
                    Debug
                  </Button>
                </div>

              
              </div>
  <div className='flex gap-2 mb-4'>
                  <Link to={'/financial/financial-report'} className=' px-2 py-1 border-b-2 border-primary    text-primary   hover:bg-gray transition-colors'>
                    Transaction

                  </Link>
                  <Link to={'/financial/profit-loss-details'} className=' px-2 py-1    text-black rounded hover:bg-gray-100 transition-colors'>
                    Profit/Loss Details
                    
                  </Link>
                </div>
              {/* Summary Section */}
              <div className="flex gap-4 mb-4 flex-wrap">
                <Card title="Summary" className="flex-1 min-w-[300px]">
                  <Row gutter={16}>
                    <Col span={8}>
                      <Statistic
                        title="Total Revenue"
                        value={summary.totalRevenue}
                        precision={2}
                        prefix="PKR"
                      />
                    </Col>
                    <Col span={8}>
                      <Statistic
                        title="Total Tax"
                        value={summary.totalTax}
                        precision={2}
                        prefix="PKR"
                      />
                    </Col>
                    <Col span={8}>
                      <Statistic
                        title="Total Discount"
                        value={summary.totalDiscount}
                        precision={2}
                        prefix="PKR"
                      />
                    </Col>
                    <Col span={8}>
                      <Statistic
                        title="Total Paid"
                        value={summary.totalPaid}
                        precision={2}
                        prefix="PKR"
                      />
                    </Col>
                    <Col span={8}>
                      <Statistic
                        title="Total Due"
                        value={summary.totalDue}
                        precision={2}
                        prefix="PKR"
                      />
                    </Col>
                    <Col span={8}>
                      <Statistic
                        title="Doctor Share"
                        value={summary.totalDoctorShare}
                        precision={2}
                        prefix="PKR"
                      />
                    </Col>
                    <Col span={8}>
                      <Statistic
                        title="Hospital Share"
                        value={summary.totalHospitalShare}
                        precision={2}
                        prefix="PKR"
                      />
                    </Col>
                    <Col span={8}>
                      <Statistic
                        title="Transactions"
                        value={summary.transactionCount}
                      />
                    </Col>
                  </Row>
                </Card>
              </div>

              {/* Filters Section */}
              <Card title="Filters" className="mb-4">
                <Row gutter={[16, 16]}>
                  <Col xs={24} sm={12} md={8} lg={6}>
                    <Select
                      style={{ width: '100%' }}
                      value={filters.department}
                      onChange={(value) =>
                        setFilters({ ...filters, department: value })
                      }
                      allowClear
                    >
                      <Option value="" disabled>
                        Select Departments
                      </Option>
                      {departments.map((dept) => (
                        <Option key={dept._id} value={dept._id}>
                          {dept.name}
                        </Option>
                      ))}
                    </Select>
                  </Col>

                  <Col xs={24} sm={12} md={8} lg={6}>
                    <Select
                      placeholder="Select Doctor"
                      style={{ width: '100%' }}
                      value={filters.doctor}
                      onChange={(value) =>
                        setFilters({ ...filters, doctor: value })
                      }
                      allowClear
                      showSearch
                      optionFilterProp="children"
                    >
                      <Option value="" disabled>
                        Select Doctor
                      </Option>
                      {doctors.map((doctor) => (
                        <Option key={doctor._id} value={doctor._id}>
                          {doctor.name}
                        </Option>
                      ))}
                    </Select>
                  </Col>

                  <Col xs={24} sm={12} md={8} lg={6}>
                    <Select
                      placeholder="Select Procedure"
                      style={{ width: '100%' }}
                      value={filters.procedure}
                      onChange={(value) =>
                        setFilters({ ...filters, procedure: value })
                      }
                      allowClear
                      showSearch
                      optionFilterProp="children"
                    >
                      <Option value="" disabled>
                        Select Procedure
                      </Option>
                      {procedures.map((proc) => (
                        <Option key={proc._id} value={proc._id}>
                          {proc.name}
                        </Option>
                      ))}
                    </Select>
                  </Col>

                  <Col xs={24} sm={12} md={8} lg={6}>
                    <Select
                      placeholder="Select Payment Mode"
                      style={{ width: '100%' }}
                      value={filters.paymentMode}
                      onChange={(value) =>
                        setFilters({ ...filters, paymentMode: value })
                      }
                      allowClear
                    >
                      <Option value="" disabled>
                        Select Payment Mode
                      </Option>
                      {paymentModes.map((mode) => (
                        <Option key={mode} value={mode}>
                          {mode}
                        </Option>
                      ))}
                    </Select>
                  </Col>

                  <Col xs={24} sm={12} md={8} lg={6}>
                    <Select
                      placeholder="Select Status"
                      style={{ width: '100%' }}
                      value={filters.status}
                      onChange={(value) =>
                        setFilters({ ...filters, status: value })
                      }
                      allowClear
                    >
                      <Option value="" disabled>
                        Select Status
                      </Option>
                      <Option value="Paid">Paid</Option>
                      <Option value="Pending">Pending</Option>
                    </Select>
                  </Col>

                  <Col xs={24} sm={12} md={8} lg={12}>
                   <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
      <Input
        type="date"
        value={filters.dateRange[0]?.format('YYYY-MM-DD') || ''}
        onChange={(e) => handleDateChange(e.target.value, 0)}
        style={{ flex: 1 }}
        max={moment().format('YYYY-MM-DD')}
      />
      <span>to</span>
      <Input
        type="date"
        value={filters.dateRange[1]?.format('YYYY-MM-DD') || ''}
        onChange={(e) => handleDateChange(e.target.value, 1)}
        style={{ flex: 1 }}
        min={filters.dateRange[0]?.format('YYYY-MM-DD')}
        max={moment().format('YYYY-MM-DD')}
      />
    </div>
                  </Col>
   


                  <Col xs={24} sm={12} md={8} lg={6}>
                    <Input
                 placeholder="Search by Patient Name, MR, Phone & CNIC"
                 value={filters.search}
                      onChange={(e) =>
                        setFilters({ ...filters, search: e.target.value })
                      }
                      allowClear
                    />
                  </Col>

                  <Col xs={24} sm={12} md={8} lg={6}>
                    <Input
                      placeholder="Min Amount"
                      value={filters.minAmount}
                      onChange={(e) =>
                        setFilters({ ...filters, minAmount: e.target.value })
                      }
                      type="number"
                    />
                  </Col>

                  <Col xs={24} sm={12} md={8} lg={6}>
                    <Input
                      placeholder="Max Amount"
                      value={filters.maxAmount}
                      onChange={(e) =>
                        setFilters({ ...filters, maxAmount: e.target.value })
                      }
                      type="number"
                    />
                  </Col>

                  <Col xs={24} className="flex justify-end gap-2">
                    <Button
                      type="default"
                      onClick={() => fetchTransactions(1, pagination.pageSize)}
                      loading={loading}
                    >
                      Search
                    </Button>
                    <Button
                      onClick={() => {
                        setFilters({
                          dateRange: [
                            moment().startOf('month'),
                            moment().endOf('day'),
                          ],
                          startDate: moment().startOf('month'),
                          endDate: moment(),
                          department: '',
                          paymentMode: '',
                          doctor: '',
                          procedure: '',
                          patientMR: '',
                          status: '',
                          minAmount: '',
                          maxAmount: '',
                          search: '',
                        });
                        setPagination({
                          current: 1,
                          pageSize: 20,
                          total: 0,
                          totalPages: 0
                        });
                      }}
                    >
                      Reset
                    </Button>
                  </Col>
                </Row>
              </Card>
            </div>

            <div ref={tableRef}>
              <Table
                columns={columns}
                dataSource={filteredTransactions}
                loading={loading}
                scroll={{ x: 2000 }}
                pagination={{
                  current: pagination.current,
                  pageSize: pagination.pageSize,
                  total: pagination.total,
                  showSizeChanger: true,
                  showTotal: (total, range) => {
                    console.log('Table pagination info:', { total, range, paginationState: pagination });
                    return `${range[0]}-${range[1]} of ${total} items`;
                  },
                  pageSizeOptions: ['10', '20', '50', '100'],
                  showQuickJumper: true,
                  hideOnSinglePage: false,
                  responsive: true,
                }}
                onChange={handleTableChange}
                bordered
                size="middle"
                locale={{
                  emptyText: 'No transactions found',
                }}
                summary={() => (
                  <Table.Summary fixed>
                    <Table.Summary.Row>
                      <Table.Summary.Cell index={0} colSpan={8} align="right">
                        <strong>Total</strong>
                      </Table.Summary.Cell>
                      <Table.Summary.Cell index={1}>
                        <strong>{summary.totalRevenue.toLocaleString()}</strong>
                      </Table.Summary.Cell>
                      <Table.Summary.Cell index={2}>
                        <strong>
                          {summary.totalDiscount.toLocaleString()}
                        </strong>
                      </Table.Summary.Cell>
                      <Table.Summary.Cell index={3}>
                        <strong>{summary.totalTax.toLocaleString()}</strong>
                      </Table.Summary.Cell>
                      <Table.Summary.Cell index={4}>
                        <strong>{summary.totalRevenue.toLocaleString()}</strong>
                      </Table.Summary.Cell>
                      <Table.Summary.Cell index={5}>
                        <strong>{summary.totalPaid.toLocaleString()}</strong>
                      </Table.Summary.Cell>
                      <Table.Summary.Cell index={6}>
                        <strong>{summary.totalDue.toLocaleString()}</strong>
                      </Table.Summary.Cell>
                      <Table.Summary.Cell index={7}>
                        <strong>
                          {summary.totalDoctorShare.toLocaleString()}
                        </strong>
                      </Table.Summary.Cell>
                      <Table.Summary.Cell index={8}>
                        <strong>
                          {summary.totalHospitalShare.toLocaleString()}
                        </strong>
                      </Table.Summary.Cell>
                      <Table.Summary.Cell
                        index={9}
                        colSpan={2}
                      ></Table.Summary.Cell>
                    </Table.Summary.Row>
                  </Table.Summary>
                )}
              />
            </div>
          </Spin>
        </div>
      </div>
    </>
  );
};

export default FinancialReports;
