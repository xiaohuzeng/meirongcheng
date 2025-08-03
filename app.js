// Supabase配置
const SUPABASE_URL = 'https://nwqziakiqysaxdfjlnia.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im53cXppYWtpcXlzYXhkZmpsbmlhIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTQxMDA2MzAsImV4cCI6MjA2OTY3NjYzMH0.tLosbI8lDHo2_OuFbNMT6MuCuPLk2WpoqXmXqoMalgU';

// 初始化Supabase客户端
const supabase = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

// 检查Supabase连接状态
async function checkSupabaseConnection() {
    try {
        const { data, error } = await supabase
            .from('services')
            .select('count')
            .limit(1);
        
        if (error) {
            console.error('Supabase连接检查失败:', error);
            return false;
        }
        
        console.log('Supabase连接正常');
        return true;
    } catch (error) {
        console.error('Supabase连接异常:', error);
        return false;
    }
}

// 全局变量
let currentUser = null;
let services = [];
let beauticians = [];

// DOM元素
const loading = document.getElementById('loading');
const message = document.getElementById('message');
const messageText = document.getElementById('messageText');

// 工具函数
function showLoading() {
    loading.style.display = 'flex';
}

function hideLoading() {
    loading.style.display = 'none';
}

function showMessage(text, type = 'info') {
    messageText.textContent = text;
    message.className = `message ${type}`;
    message.style.display = 'flex';
    
    setTimeout(() => {
        message.style.display = 'none';
    }, 5000);
}

function formatDate(date) {
    return new Date(date).toLocaleDateString('zh-CN');
}

function formatTime(time) {
    return time.substring(0, 5);
}

function formatDateTime(date, time) {
    return `${formatDate(date)} ${formatTime(time)}`;
}

// 导航功能
function showSection(sectionId) {
    // 隐藏所有section
    document.querySelectorAll('.section').forEach(section => {
        section.classList.remove('active');
    });
    
    // 显示目标section
    document.getElementById(sectionId).classList.add('active');
    
    // 更新导航链接状态
    document.querySelectorAll('.nav-link').forEach(link => {
        link.classList.remove('active');
    });
    
    // 激活对应的导航链接
    const navLink = document.querySelector(`[href="#${sectionId}"]`);
    if (navLink) {
        navLink.classList.add('active');
    }
}

// 初始化页面
async function initPage() {
    try {
        console.log('开始初始化页面...');
        showLoading();
        
        // 检查Supabase连接
        console.log('检查Supabase连接...');
        const { data, error } = await supabase.from('services').select('count').limit(1);
        if (error) {
            console.error('Supabase连接失败:', error);
            throw new Error('数据库连接失败');
        }
        console.log('Supabase连接成功');
        
        // 分步骤初始化
        console.log('加载服务数据...');
        await loadServices();
        
        console.log('加载美容师数据...');
        await loadBeauticians();
        
        console.log('设置事件监听器...');
        setupEventListeners();
        
        // 设置日期选择器的最小日期为今天
        const today = new Date().toISOString().split('T')[0];
        const dateInput = document.getElementById('appointmentDate');
        if (dateInput) {
            dateInput.min = today;
            console.log('设置日期选择器最小日期:', today);
        }
        
        console.log('页面初始化完成');
        hideLoading();
        showMessage('页面加载成功', 'success');
        
    } catch (error) {
        console.error('初始化失败:', error);
        showMessage(`页面初始化失败: ${error.message}，请刷新重试`, 'error');
        hideLoading();
        
        // 添加重试按钮
        addRetryButton();
    }
}

// 添加重试按钮
function addRetryButton() {
    const retryButton = document.createElement('button');
    retryButton.textContent = '重试';
    retryButton.className = 'btn btn-primary';
    retryButton.style.marginTop = '1rem';
    retryButton.onclick = () => {
        location.reload();
    };
    
    const main = document.querySelector('.main');
    if (main) {
        main.appendChild(retryButton);
    }
}

// 加载服务数据
async function loadServices() {
    try {
        const { data, error } = await supabase
            .from('services')
            .select('*')
            .eq('is_active', true)
            .order('name');
        
        if (error) throw error;
        
        services = data;
        renderServices();
        populateServiceSelect();
    } catch (error) {
        console.error('加载服务失败:', error);
        showMessage('加载服务数据失败', 'error');
    }
}

// 加载美容师数据
async function loadBeauticians() {
    try {
        const { data, error } = await supabase
            .from('beauticians')
            .select('*')
            .eq('is_active', true)
            .order('name');
        
        if (error) throw error;
        
        beauticians = data;
    } catch (error) {
        console.error('加载美容师失败:', error);
        showMessage('加载美容师数据失败', 'error');
    }
}

// 渲染服务列表
function renderServices() {
    const servicesGrid = document.getElementById('servicesGrid');
    if (!servicesGrid) return;
    
    servicesGrid.innerHTML = services.map(service => `
        <div class="service-card">
            <h3>${service.name}</h3>
            <p>${service.description}</p>
            <div class="price">¥${service.price}</div>
            <div class="duration">时长: ${service.duration}分钟</div>
            <div class="category">类别: ${service.category}</div>
        </div>
    `).join('');
}

// 填充服务选择器
function populateServiceSelect() {
    const serviceSelect = document.getElementById('serviceSelect');
    if (!serviceSelect) return;
    
    serviceSelect.innerHTML = '<option value="">请选择服务项目</option>' +
        services.map(service => 
            `<option value="${service.id}">${service.name} - ¥${service.price}</option>`
        ).join('');
}

// 获取可用时间段
async function getAvailableTimeSlots(date, serviceId) {
    try {
        console.log('调用get_available_slots函数，参数:', { date, serviceId });
        
        const { data, error } = await supabase
            .rpc('get_available_slots', {
                p_date: date,
                p_service_id: serviceId
            });
        
        if (error) {
            console.error('Supabase RPC调用失败:', error);
            throw error;
        }
        
        console.log('RPC调用成功，返回数据:', data);
        return data || [];
        
    } catch (error) {
        console.error('获取可用时间段失败:', error);
        
        // 如果RPC函数失败，尝试使用备用方案
        console.log('尝试备用方案获取时间段...');
        return getFallbackTimeSlots(date);
    }
}

// 备用时间段获取方案
function getFallbackTimeSlots(date) {
    console.log('使用备用时间段方案');
    
    // 根据日期返回固定的时间段
    const dayOfWeek = new Date(date).getDay();
    const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;
    
    if (isWeekend) {
        // 周末时间段
        return [
            { start_time: '10:00', end_time: '11:00' },
            { start_time: '11:00', end_time: '12:00' },
            { start_time: '14:00', end_time: '15:00' },
            { start_time: '15:00', end_time: '16:00' },
            { start_time: '16:00', end_time: '17:00' }
        ];
    } else {
        // 工作日时间段
        return [
            { start_time: '09:00', end_time: '10:00' },
            { start_time: '10:00', end_time: '11:00' },
            { start_time: '11:00', end_time: '12:00' },
            { start_time: '14:00', end_time: '15:00' },
            { start_time: '15:00', end_time: '16:00' },
            { start_time: '16:00', end_time: '17:00' },
            { start_time: '17:00', end_time: '18:00' }
        ];
    }
}

// 填充时间段选择器
async function populateTimeSlots() {
    console.log('开始填充时间段...');
    
    const dateInput = document.getElementById('appointmentDate');
    const serviceSelect = document.getElementById('serviceSelect');
    const timeSlotSelect = document.getElementById('timeSlot');
    
    if (!dateInput || !serviceSelect || !timeSlotSelect) {
        console.error('找不到必要的DOM元素');
        return;
    }
    
    console.log('日期值:', dateInput.value);
    console.log('服务值:', serviceSelect.value);
    
    if (!dateInput.value || !serviceSelect.value) {
        timeSlotSelect.innerHTML = '<option value="">请先选择日期和服务</option>';
        console.log('日期或服务未选择，重置时间段');
        return;
    }
    
    showLoading();
    
    try {
        console.log('获取可用时间段...');
        const timeSlots = await getAvailableTimeSlots(dateInput.value, serviceSelect.value);
        console.log('获取到的时间段:', timeSlots);
        
        if (!timeSlots || timeSlots.length === 0) {
            timeSlotSelect.innerHTML = '<option value="">该日期无可用时间段</option>';
            console.log('没有可用时间段');
        } else {
            timeSlotSelect.innerHTML = '<option value="">请选择时间段</option>' +
                timeSlots.map(slot => 
                    `<option value="${slot.start_time}-${slot.end_time}">${formatTime(slot.start_time)} - ${formatTime(slot.end_time)}</option>`
                ).join('');
            console.log('时间段填充完成');
        }
    } catch (error) {
        console.error('获取时间段失败:', error);
        timeSlotSelect.innerHTML = '<option value="">获取时间段失败</option>';
        showMessage('获取时间段失败，请重试', 'error');
    } finally {
        hideLoading();
    }
}

// 提交预约
async function submitAppointment(formData) {
    try {
        showLoading();
        
        // 检查客户是否已存在
        let customerId;
        const { data: existingCustomer } = await supabase
            .from('customers')
            .select('id')
            .eq('phone', formData.customerPhone)
            .single();
        
        if (existingCustomer) {
            customerId = existingCustomer.id;
        } else {
            // 创建新客户
            const { data: newCustomer, error: customerError } = await supabase
                .from('customers')
                .insert({
                    name: formData.customerName,
                    phone: formData.customerPhone,
                    email: formData.customerEmail
                })
                .select('id')
                .single();
            
            if (customerError) throw customerError;
            customerId = newCustomer.id;
        }
        
        // 解析时间段
        const [startTime, endTime] = formData.timeSlot.split('-');
        
        // 创建预约
        const { error: appointmentError } = await supabase
            .from('appointments')
            .insert({
                customer_id: customerId,
                service_id: formData.serviceSelect,
                appointment_date: formData.appointmentDate,
                start_time: startTime,
                end_time: endTime,
                notes: formData.appointmentNotes
            });
        
        if (appointmentError) throw appointmentError;
        
        showMessage('预约提交成功！我们会尽快与您联系确认。', 'success');
        document.getElementById('appointmentForm').reset();
        
    } catch (error) {
        console.error('提交预约失败:', error);
        showMessage('预约提交失败，请重试', 'error');
    } finally {
        hideLoading();
    }
}

// 查询预约
async function queryAppointments(phone) {
    try {
        showLoading();
        
        const { data, error } = await supabase
            .from('appointment_details')
            .select('*')
            .eq('customer_phone', phone)
            .order('appointment_date', { ascending: false });
        
        if (error) throw error;
        
        renderQueryResults(data);
        
    } catch (error) {
        console.error('查询预约失败:', error);
        showMessage('查询预约失败', 'error');
    } finally {
        hideLoading();
    }
}

// 渲染查询结果
function renderQueryResults(appointments) {
    const queryResults = document.getElementById('queryResults');
    if (!queryResults) return;
    
    if (appointments.length === 0) {
        queryResults.innerHTML = '<p class="no-results">未找到相关预约记录</p>';
        return;
    }
    
    queryResults.innerHTML = appointments.map(appointment => `
        <div class="appointment-item ${appointment.status}">
            <div class="appointment-header">
                <h4>${appointment.service_name}</h4>
                <span class="status ${appointment.status}">${getStatusText(appointment.status)}</span>
            </div>
            <div class="appointment-details">
                <p><strong>预约时间:</strong> ${formatDateTime(appointment.appointment_date, appointment.start_time)}</p>
                <p><strong>服务时长:</strong> ${appointment.duration}分钟</p>
                <p><strong>服务价格:</strong> ¥${appointment.price}</p>
                <p><strong>美容师:</strong> ${appointment.beautician_name || '待分配'}</p>
                ${appointment.notes ? `<p><strong>备注:</strong> ${appointment.notes}</p>` : ''}
            </div>
        </div>
    `).join('');
}

// 获取状态文本
function getStatusText(status) {
    const statusMap = {
        'pending': '待确认',
        'confirmed': '已确认',
        'completed': '已完成',
        'cancelled': '已取消'
    };
    return statusMap[status] || status;
}

// 显示管理面板
function showAdminPanel() {
    // 管理面板直接显示，无需登录验证
    document.getElementById('adminPanel').style.display = 'block';
    loadAdminData();
}

// 加载管理数据
async function loadAdminData() {
    await loadAppointmentsForAdmin();
    await loadCustomersForAdmin();
    await loadServicesForAdmin();
    await loadBeauticiansForAdmin();
}

// 加载预约数据（管理员）
async function loadAppointmentsForAdmin() {
    try {
        const { data, error } = await supabase
            .from('appointment_details')
            .select('*')
            .order('appointment_date', { ascending: false });
        
        if (error) throw error;
        
        renderAppointmentsForAdmin(data);
    } catch (error) {
        console.error('加载预约数据失败:', error);
        showMessage('加载预约数据失败', 'error');
    }
}

// 渲染预约列表（管理员）
function renderAppointmentsForAdmin(appointments) {
    const appointmentsList = document.getElementById('appointmentsList');
    if (!appointmentsList) return;
    
    // 更新统计数据
    updateAppointmentStats(appointments);
    
    appointmentsList.innerHTML = appointments.map(appointment => `
        <div class="appointment-card ${appointment.status}">
            <div class="appointment-header">
                <div class="appointment-info">
                    <h4>${appointment.customer_name} - ${appointment.service_name}</h4>
                    <span class="status-badge ${appointment.status}">${getStatusText(appointment.status)}</span>
                </div>
                <div class="appointment-id">
                    <small>ID: ${appointment.id.substring(0, 8)}...</small>
                </div>
            </div>
            
            <div class="appointment-details">
                <div class="appointment-detail">
                    <i class="fas fa-user"></i>
                    <span>${appointment.customer_name}</span>
                </div>
                <div class="appointment-detail">
                    <i class="fas fa-phone"></i>
                    <span>${appointment.customer_phone}</span>
                </div>
                <div class="appointment-detail">
                    <i class="fas fa-spa"></i>
                    <span>${appointment.service_name}</span>
                </div>
                <div class="appointment-detail">
                    <i class="fas fa-calendar"></i>
                    <span>${formatDate(appointment.appointment_date)}</span>
                </div>
                <div class="appointment-detail">
                    <i class="fas fa-clock"></i>
                    <span>${formatTime(appointment.start_time)}</span>
                </div>
                <div class="appointment-detail">
                    <i class="fas fa-comment"></i>
                    <span>${appointment.notes || '-'}</span>
                </div>
            </div>
            
            <div class="appointment-actions">
                ${getActionButtons(appointment)}
            </div>
        </div>
    `).join('');
}

// 获取操作按钮
function getActionButtons(appointment) {
    const buttons = [];
    
    switch(appointment.status) {
        case 'pending':
            buttons.push(`
                <button class="btn-confirm" onclick="updateAppointmentStatus('${appointment.id}', 'confirmed')">
                    <i class="fas fa-check"></i> 确认预约
                </button>
                <button class="btn-cancel" onclick="updateAppointmentStatus('${appointment.id}', 'cancelled')">
                    <i class="fas fa-times"></i> 取消预约
                </button>
            `);
            break;
        case 'confirmed':
            buttons.push(`
                <button class="btn-complete" onclick="updateAppointmentStatus('${appointment.id}', 'completed')">
                    <i class="fas fa-check-double"></i> 完成服务
                </button>
                <button class="btn-cancel" onclick="updateAppointmentStatus('${appointment.id}', 'cancelled')">
                    <i class="fas fa-times"></i> 取消预约
                </button>
            `);
            break;
        case 'completed':
            buttons.push(`
                <span class="status-badge completed">已完成</span>
            `);
            break;
        case 'cancelled':
            buttons.push(`
                <span class="status-badge cancelled">已取消</span>
            `);
            break;
    }
    
    return buttons.join('');
}

// 更新预约统计数据
function updateAppointmentStats(appointments) {
    const stats = {
        total: appointments.length,
        pending: appointments.filter(a => a.status === 'pending').length,
        confirmed: appointments.filter(a => a.status === 'confirmed').length,
        completed: appointments.filter(a => a.status === 'completed').length,
        cancelled: appointments.filter(a => a.status === 'cancelled').length
    };
    
    document.getElementById('totalAppointments').textContent = stats.total;
    document.getElementById('pendingAppointments').textContent = stats.pending;
    document.getElementById('confirmedAppointments').textContent = stats.confirmed;
    document.getElementById('completedAppointments').textContent = stats.completed;
}

// 更新预约状态
async function updateAppointmentStatus(appointmentId, status) {
    try {
        showLoading();
        
        const { error } = await supabase
            .from('appointments')
            .update({ status })
            .eq('id', appointmentId);
        
        if (error) throw error;
        
        showMessage('状态更新成功', 'success');
        await loadAppointmentsForAdmin();
        hideLoading();
    } catch (error) {
        console.error('更新状态失败:', error);
        showMessage('更新状态失败', 'error');
        hideLoading();
    }
}

// 刷新管理数据
async function refreshAdminData() {
    try {
        showLoading();
        await loadAdminData();
        showMessage('数据刷新成功', 'success');
        hideLoading();
    } catch (error) {
        console.error('刷新数据失败:', error);
        showMessage('刷新数据失败', 'error');
        hideLoading();
    }
}

// 只显示待确认的预约
async function showPendingOnly() {
    try {
        showLoading();
        
        const { data, error } = await supabase
            .from('appointment_details')
            .select('*')
            .eq('status', 'pending')
            .order('appointment_date', { ascending: true });
        
        if (error) throw error;
        
        renderAppointmentsForAdmin(data);
        showMessage('已筛选待确认预约', 'info');
        hideLoading();
    } catch (error) {
        console.error('筛选失败:', error);
        showMessage('筛选失败', 'error');
        hideLoading();
    }
}

// 显示所有预约
async function showAllAppointments() {
    try {
        showLoading();
        await loadAppointmentsForAdmin();
        showMessage('显示所有预约', 'info');
        hideLoading();
    } catch (error) {
        console.error('加载失败:', error);
        showMessage('加载失败', 'error');
        hideLoading();
    }
}

// 筛选预约
async function filterAppointments() {
    try {
        showLoading();
        
        const statusFilter = document.getElementById('statusFilter').value;
        const dateFilter = document.getElementById('dateFilter').value;
        
        let query = supabase
            .from('appointment_details')
            .select('*');
        
        if (statusFilter) {
            query = query.eq('status', statusFilter);
        }
        
        if (dateFilter) {
            query = query.eq('appointment_date', dateFilter);
        }
        
        const { data, error } = await query.order('appointment_date', { ascending: false });
        
        if (error) throw error;
        
        renderAppointmentsForAdmin(data);
        showMessage('筛选完成', 'info');
        hideLoading();
    } catch (error) {
        console.error('筛选失败:', error);
        showMessage('筛选失败', 'error');
        hideLoading();
    }
}

// 加载客户数据（管理员）
async function loadCustomersForAdmin() {
    try {
        const { data, error } = await supabase
            .from('customers')
            .select('*')
            .order('created_at', { ascending: false });
        
        if (error) throw error;
        
        renderCustomersForAdmin(data);
    } catch (error) {
        console.error('加载客户数据失败:', error);
        showMessage('加载客户数据失败', 'error');
    }
}

// 渲染客户列表（管理员）
function renderCustomersForAdmin(customers) {
    const customersList = document.getElementById('customersList');
    if (!customersList) return;
    
    customersList.innerHTML = customers.map(customer => `
        <div class="list-item">
            <div class="customer-info">
                <h4>${customer.name}</h4>
                <p>电话: ${customer.phone}</p>
                <p>邮箱: ${customer.email || '未填写'}</p>
                <p>注册时间: ${formatDate(customer.created_at)}</p>
            </div>
        </div>
    `).join('');
}

// 加载服务数据（管理员）
async function loadServicesForAdmin() {
    try {
        const { data, error } = await supabase
            .from('services')
            .select('*')
            .order('name');
        
        if (error) throw error;
        
        renderServicesForAdmin(data);
    } catch (error) {
        console.error('加载服务数据失败:', error);
        showMessage('加载服务数据失败', 'error');
    }
}

// 渲染服务列表（管理员）
function renderServicesForAdmin(services) {
    const servicesList = document.getElementById('servicesList');
    if (!servicesList) return;
    
    servicesList.innerHTML = services.map(service => `
        <div class="list-item">
            <div class="service-info">
                <h4>${service.name}</h4>
                <p>价格: ¥${service.price}</p>
                <p>时长: ${service.duration}分钟</p>
                <p>类别: ${service.category}</p>
                <p>状态: ${service.is_active ? '启用' : '禁用'}</p>
            </div>
        </div>
    `).join('');
}

// 加载美容师数据（管理员）
async function loadBeauticiansForAdmin() {
    try {
        const { data, error } = await supabase
            .from('beauticians')
            .select('*')
            .order('name');
        
        if (error) throw error;
        
        renderBeauticiansForAdmin(data);
    } catch (error) {
        console.error('加载美容师数据失败:', error);
        showMessage('加载美容师数据失败', 'error');
    }
}

// 渲染美容师列表（管理员）
function renderBeauticiansForAdmin(beauticians) {
    const beauticiansList = document.getElementById('beauticiansList');
    if (!beauticiansList) return;
    
    beauticiansList.innerHTML = beauticians.map(beautician => `
        <div class="list-item">
            <div class="beautician-info">
                <h4>${beautician.name}</h4>
                <p>电话: ${beautician.phone}</p>
                <p>邮箱: ${beautician.email}</p>
                <p>专长: ${beautician.specialties ? beautician.specialties.join(', ') : '未设置'}</p>
                <p>状态: ${beautician.is_active ? '在职' : '离职'}</p>
            </div>
        </div>
    `).join('');
}

// 设置事件监听器
function setupEventListeners() {
    // 导航链接点击事件
    document.querySelectorAll('.nav-link').forEach(link => {
        link.addEventListener('click', (e) => {
            e.preventDefault();
            const sectionId = link.getAttribute('href').substring(1);
            showSection(sectionId);
        });
    });
    
    // 预约表单提交
    document.getElementById('appointmentForm').addEventListener('submit', async (e) => {
        e.preventDefault();
        
        const formData = {
            customerName: document.getElementById('customerName').value,
            customerPhone: document.getElementById('customerPhone').value,
            customerEmail: document.getElementById('customerEmail').value,
            serviceSelect: document.getElementById('serviceSelect').value,
            appointmentDate: document.getElementById('appointmentDate').value,
            timeSlot: document.getElementById('timeSlot').value,
            appointmentNotes: document.getElementById('appointmentNotes').value
        };
        
        if (!formData.timeSlot || formData.timeSlot === '请先选择日期和服务') {
            showMessage('请选择有效的时间段', 'error');
            return;
        }
        
        await submitAppointment(formData);
    });
    
    // 查询表单提交
    document.getElementById('queryForm').addEventListener('submit', async (e) => {
        e.preventDefault();
        
        const phone = document.getElementById('queryPhone').value;
        if (!phone) {
            showMessage('请输入手机号', 'error');
            return;
        }
        
        await queryAppointments(phone);
    });
    
    // 管理后台直接显示（已移除登录验证）
    // 在页面加载时自动显示管理面板
    if (window.location.hash === '#admin') {
        showAdminPanel();
    }
    
    // 日期和服务选择变化时更新时间段
    const dateInput = document.getElementById('appointmentDate');
    const serviceSelect = document.getElementById('serviceSelect');
    
    if (dateInput) {
        console.log('绑定日期选择器事件');
        dateInput.addEventListener('change', () => {
            console.log('日期选择变化:', dateInput.value);
            populateTimeSlots();
        });
    }
    
    if (serviceSelect) {
        console.log('绑定服务选择器事件');
        serviceSelect.addEventListener('change', () => {
            console.log('服务选择变化:', serviceSelect.value);
            populateTimeSlots();
        });
    }
    
    // 管理后台标签切换
    document.querySelectorAll('.tab-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            const tabName = btn.getAttribute('data-tab');
            
            // 更新按钮状态
            document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            
            // 更新标签页内容
            document.querySelectorAll('.tab-pane').forEach(pane => pane.classList.remove('active'));
            document.getElementById(tabName).classList.add('active');
        });
    });
    
    // 筛选功能事件监听
    const statusFilter = document.getElementById('statusFilter');
    const dateFilter = document.getElementById('dateFilter');
    
    if (statusFilter) {
        statusFilter.addEventListener('change', filterAppointments);
    }
    
    if (dateFilter) {
        dateFilter.addEventListener('change', filterAppointments);
    }
    
    // 消息关闭按钮
    document.querySelector('.message-close').addEventListener('click', () => {
        message.style.display = 'none';
    });
}

// 页面加载完成后初始化
document.addEventListener('DOMContentLoaded', initPage); 