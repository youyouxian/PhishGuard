// content.js

// 用于存储“正在分析”的通知元素，以便后续更新
if (typeof bcLoadingNotification === 'undefined') {
  var bcLoadingNotification = null; // 用var声明（全局作用域可重复赋值）
}

// 监听来自 background.js 的消息
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === 'show_result') {
    const result = request.result;
    const model = request.model;

    if (model === 'A') {
      // 如果是模型 A 的结果，直接显示
      displayResultA(result);
    } else if (model === 'BC') {
      // 如果是模型 BC 的结果，更新或替换“正在分析”的通知
      displayResultBC(result);
    }
  } else if (request.action === 'show_error') {
    const error = request.error;
    displayError(error);
  } else if (request.action === 'show_bc_loading') {
    // 显示 BC 模型的“正在分析”提示
    showBCLoadingNotification();
  }
});

// 显示模型 A 的结果
function displayResultA(result) {
  const notification = document.createElement('div');
  // 关键步骤 1：添加唯一 ID
  notification.id = 'result-a-notification'; 

  notification.style.cssText = `
    position: fixed;
    top: 20px;
    right: 20px;
    padding: 15px 20px;
    border-radius: 8px;
    box-shadow: 0 4px 12px rgba(0,0,0,0.15);
    z-index: 9999999;
    font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
    max-width: 350px;
    transition: opacity 0.3s ease, transform 0.3s ease;
    background-color: #f5fafe; /* 浅蓝色背景，区分于 BC */
    borderLeft: 4px solid #3b82f6; /* 蓝色边框 */
  `;

  notification.innerHTML = `
    <div style="display: flex; align-items: center; gap: 10px; margin-bottom: 8px;">
      <span style="font-size: 20px;">⚡</span>
      <strong style="font-size: 16px; color: #1d4ed8;">快速检测结果</strong>
    </div>
    <p style="margin: 4px 0; color: #1e40af;">URL: <code style="font-size: 12px;">${result.url}</code></p>
    <p style="margin: 4px 0; color: #1e40af;">风险等级: <strong>${result.risk_label}</strong></p>
    <p style="margin: 4px 0; color: #1e40af;">风险分数: ${result.risk_score} / 100</p>
    <button class="close-notification" style="margin-top: 10px; padding: 4px 8px; background: #dbeafe; border: none; border-radius: 4px; cursor: pointer;">关闭</button>
  `;

  document.body.appendChild(notification);

  // 触发 A 弹窗的显示动画
  setTimeout(() => {
    notification.style.opacity = '1';
    notification.style.transform = 'translateY(0)';
  }, 10);

  setupCloseButton(notification);
}

// 显示 BC 模型的“正在分析”提示
function showBCLoadingNotification() {
  // 如果已经存在，则先移除
  if (bcLoadingNotification) {
    bcLoadingNotification.remove();
  }

  bcLoadingNotification = document.createElement('div');
  // 先不设置 top，只设置其他样式
  bcLoadingNotification.style.cssText = `
    position: fixed;
    right: 20px; /* 与第一个弹窗右对齐 */
    padding: 15px 20px;
    border-radius: 8px;
    box-shadow: 0 4px 12px rgba(0,0,0,0.15);
    z-index: 9999999;
    font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
    max-width: 350px;
    transition: opacity 0.3s ease, transform 0.3s ease;
    background-color: #f8fafc;
    borderLeft: 4px solid #f59e0b; /* 黄色边框 */
    opacity: 0; /* 初始透明 */
    transform: translateY(-20px); /* 初始上移 */
  `;

  bcLoadingNotification.innerHTML = `
    <div style="display: flex; align-items: center; gap: 10px; margin-bottom: 8px;">
      <span style="font-size: 20px;">🔍</span>
      <strong style="font-size: 16px; color: #78350f;">正在深度分析 (BC)...</strong>
    </div>
    <p style="margin: 4px 0; color: #78350f;">我们正在使用更精确的模型对 URL 进行二次验证，请稍候...</p>
  `;

  document.body.appendChild(bcLoadingNotification);

  // 关键步骤 2 & 3：等待并使用 getBoundingClientRect 计算位置
  setTimeout(() => {
    const resultAElement = document.getElementById('result-a-notification');

    if (resultAElement) {
      // getBoundingClientRect() 返回的是一个包含 top, right, bottom, left 等属性的对象
      const rect = resultAElement.getBoundingClientRect();
      
      // 第二个弹窗的 top 应该等于第一个弹窗的 bottom 加上一些间距
      const topPosition = rect.bottom + 10; // 10px 的间距
      
      console.log(`[Content] 找到A弹窗，位置信息: bottom=${rect.bottom}, 为BC弹窗设置top=${topPosition}px`);

      bcLoadingNotification.style.top = `${topPosition}px`;
    } else {
      // 如果找不到 A 弹窗，使用默认位置
      console.warn("[Content] 未找到A弹窗，使用默认位置显示BC加载提示。");
      bcLoadingNotification.style.top = '20px';
    }
    
    // 触发 BC 弹窗的显示动画
    bcLoadingNotification.style.opacity = '1';
    bcLoadingNotification.style.transform = 'translateY(0)';

  }, 100); // 等待 100ms，确保 A 弹窗已渲染
}

// 显示或更新 BC 模型的最终结果
// 显示 BC 模型的最终结果
function displayResultBC(result) {
  // 1. 如果“正在分析”的提示框还在，先移除它
  if (bcLoadingNotification) {
    bcLoadingNotification.remove();
    bcLoadingNotification = null; // 重置引用
  }

  // 2. 创建一个全新的结果通知框
  const notification = document.createElement('div');
  
  // 3. 根据结果设置样式 (危险/安全)
  const isPhish = result.is_phish;
  const bgColor = isPhish ? '#fff5f5' : '#f0fdf4';
  const borderColor = isPhish ? '4px solid #e53e3e' : '4px solid #10b981';
  const titleEmoji = isPhish ? '⚠️' : '✅';
  const titleText = isPhish ? '深度检测 - 高风险 URL' : '深度检测 - 安全 URL';
  const titleColor = isPhish ? '#c53030' : '#047857';
  const textColor = isPhish ? '#742a2a' : '#065f46';
  const buttonBg = isPhish ? '#feb2b2' : '#bbf7d0';

  notification.style.cssText = `
    position: fixed;
    right: 20px;
    padding: 15px 20px;
    border-radius: 8px;
    box-shadow: 0 4px 12px rgba(0,0,0,0.15);
    z-index: 9999999;
    font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
    max-width: 350px;
    transition: opacity 0.3s ease, transform 0.3s ease;
    background-color: ${bgColor};
    borderLeft: ${borderColor};
    opacity: 0; /* 初始透明 */
    transform: translateY(-20px); /* 初始上移 */
  `;

  notification.innerHTML = `
    <div style="display: flex; align-items: center; gap: 10px; margin-bottom: 8px;">
      <span style="font-size: 20px;">${titleEmoji}</span>
      <strong style="font-size: 16px; color: ${titleColor};">${titleText}</strong>
    </div>
    <p style="margin: 4px 0; color: ${textColor}; word-break: break-all;">URL: <code style="font-size: 12px;">${result.url}</code></p>
    <p style="margin: 4px 0; color: ${textColor};">检测结果: <strong>${result.prediction}</strong></p>
    <p style="margin: 4px 0; color: ${textColor};">品牌异常: ${result.F_brand_flag ? '是' : '否'}</p>
    <p style="margin: 4px 0; color: ${textColor};">意图可疑: ${result.F_intent_flag ? '是' : '否'}</p>
    <button class="close-notification" style="margin-top: 10px; padding: 4px 8px; background: ${buttonBg}; border: none; border-radius: 4px; cursor: pointer;">关闭</button>
  `;

  // 4. 动态计算位置，显示在 A 结果的下方
  document.body.appendChild(notification);

  setTimeout(() => {
    const resultAElement = document.getElementById('result-a-notification');
    if (resultAElement) {
      const rect = resultAElement.getBoundingClientRect();
      const topPosition = rect.bottom + 10;
      notification.style.top = `${topPosition}px`;
    } else {
      notification.style.top = '20px'; // Fallback
    }
    
    // 触发显示动画
    notification.style.opacity = '1';
    notification.style.transform = 'translateY(0)';
  }, 10);

  // 5. 设置关闭按钮
  setupCloseButton(notification);
}

// 显示错误信息
function displayError(errorMessage) {
  const notification = document.createElement('div');
  notification.style.cssText = `
    position: fixed;
    top: 20px;
    right: 20px;
    padding: 15px 20px;
    border-radius: 8px;
    box-shadow: 0 4px 12px rgba(0,0,0,0.15);
    z-index: 9999999;
    font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
    max-width: 350px;
    background-color: #fef2f2;
    borderLeft: 4px solid #dc2626;
  `;
  notification.innerHTML = `
    <div style="display: flex; align-items: center; gap: 10px; margin-bottom: 8px;">
      <span style="font-size: 20px;">❌</span>
      <strong style="font-size: 16px; color: #b91c1c;">检测服务错误</strong>
    </div>
    <p style="margin: 4px 0; color: #7f1d1d;">${errorMessage}</p>
    <button class="close-notification" style="margin-top: 10px; padding: 4px 8px; background: #fecaca; border: none; border-radius: 4px; cursor: pointer;">关闭</button>
  `;
  document.body.appendChild(notification);
  setupCloseButton(notification);
}

// 为通知设置关闭按钮的通用函数
function setupCloseButton(notificationElement) {
  const closeButton = notificationElement.querySelector('.close-notification');
  if (closeButton) {
    closeButton.addEventListener('click', () => {
      notificationElement.style.opacity = '0';
      notificationElement.style.transform = 'translateY(-20px)';
      setTimeout(() => notificationElement.remove(), 300);
      // 如果关闭的是“正在分析”的通知，要清空引用
      if (notificationElement === bcLoadingNotification) {
        bcLoadingNotification = null;
      }
    });
  }
  
  // 自动关闭
  setTimeout(() => {
    notificationElement.style.opacity = '0';
    notificationElement.style.transform = 'translateY(-20px)';
    setTimeout(() => notificationElement.remove(), 300);
    if (notificationElement === bcLoadingNotification) {
      bcLoadingNotification = null;
    }
  }, 10000); // 10秒后自动消失
}