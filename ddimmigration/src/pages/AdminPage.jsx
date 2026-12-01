import { useEffect, useMemo, useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { getCurrentCognitoSession, userPool } from '../auth/cognito.js'
import VisaPortalMaterialsPage from './VisaPortalMaterialsPage.jsx'

const SHOW_ALL_ANSWER_URL =
  'https://y6imnkbld5.execute-api.ap-southeast-2.amazonaws.com/default/showAllanswer'
const SHOW_SURVEY_URL =
  'https://m0swbhpph9.execute-api.ap-southeast-2.amazonaws.com/default/showSurvey'
const SHOW_VISA_PROFILES_URL =
  'https://aixwxfo4xg.execute-api.ap-southeast-2.amazonaws.com/default/showVisaProfiles'
const UPDATE_VISA_PROFILE_URL =
  'https://wx34ecupwj.execute-api.ap-southeast-2.amazonaws.com/default/updateVisaProfile'
const DELETE_VISA_PROFILE_URL =
  'https://41uill5fg6.execute-api.ap-southeast-2.amazonaws.com/default/deleteVisaProfile'
const SHOW_REFERRALS_URL =
  'https://qghiyn141i.execute-api.ap-southeast-2.amazonaws.com/default/showReferrals'
const SURVEY_PAGE_SIZE = 20

const TAB_OPTIONS = [
  { id: 'work_visa', label: '工签' },
  { id: 'student_visa', label: '学签' },
  { id: 'visitor_visa', label: '旅游签' },
]

function getCognitoGroups(payload) {
  const groups = payload?.['cognito:groups']
  if (Array.isArray(groups)) return groups
  if (typeof groups === 'string') {
    return groups.split(',').map((group) => group.trim()).filter(Boolean)
  }
  return []
}

function makeAuthHeaders(token, includeJson = false) {
  return {
    ...(includeJson ? { 'Content-Type': 'application/json' } : {}),
    ...(token ? { Authorization: token } : {}),
  }
}

function makePlainJsonHeaders() {
  return { 'Content-Type': 'text/plain;charset=UTF-8' }
}

function buildPageItems(current, total) {
  if (total <= 7) {
    return Array.from({ length: total }, (_, i) => i + 1)
  }
  const items = [1]
  const start = Math.max(2, current - 1)
  const end = Math.min(total - 1, current + 1)
  if (start > 2) items.push('ellipsis-left')
  for (let i = start; i <= end; i += 1) items.push(i)
  if (end < total - 1) items.push('ellipsis-right')
  items.push(total)
  return items
}

function displayValue(value) {
  if (value == null || value === '') return '-'
  if (typeof value === 'boolean') return value ? '是' : '否'
  return String(value)
}

function formatTime(value) {
  if (!value) return '-'
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return String(value)
  return d.toLocaleString('zh-CN', { hour12: false })
}

function formatRecommendedPath(value) {
  const raw = displayValue(value)
  const map = {
    master_with_language: '硕士+语言班路径',
    master_direct: '硕士直录路径',
    bachelor_pathway: '本科路径',
    diploma_pathway: '大专文凭路径',
    language_only: '纯语言课程路径',
  }
  return map[raw] || raw
}

function formatWorkSubType(value) {
  const raw = displayValue(value)
  const map = {
    chef_pathway: '厨师路径',
    welder_pathway: '焊工路径',
    carpenter_pathway: '木工路径',
    automotive_pathway: '汽修路径',
    construction_pathway: '建筑路径',
    care_pathway: '护理路径',
    electrician_pathway: '电工路径',
    plumber_pathway: '水工路径',
    general_work_visa: '通用工签路径',
  }
  return map[raw] || raw
}

function getRiskToneClass(value) {
  const raw = String(value || '').trim()
  if (raw === '高') return 'admin-level admin-level--risk-high'
  if (raw === '中') return 'admin-level admin-level--risk-mid'
  if (raw === '低') return 'admin-level admin-level--risk-low'
  return 'admin-level'
}

function getFeasibilityToneClass(value) {
  const raw = String(value || '').trim()
  if (raw === '高') return 'admin-level admin-level--feas-high'
  if (raw === '中') return 'admin-level admin-level--feas-mid'
  if (raw === '低') return 'admin-level admin-level--feas-low'
  return 'admin-level'
}

function buildChatbotResult(item) {
  return {
    sessionId: item.sessionId ?? null,
    intent: item.intent ?? null,
    done: true,
    reply: item.reply ?? null,
    answers: item.answers || {},
    summary: item.summary || {},
    subType: item.subType ?? null,
  }
}

function WorkVisaCard({ item }) {
  const answers = item.answers || {}
  const summary = item.summary || {}
  const feasibility = displayValue(item.feasibility || summary.feasibility)
  const riskLevel = displayValue(item.riskLevel || summary.riskLevel)
  const refusalReason = displayValue(summary.refusalReason || answers.refusal_reason)
  return (
    <article className="admin-lead-card">
      <header className="admin-lead-header">
        <h3 className="admin-lead-title">微信号：{displayValue(item.wechat)}</h3>
        <p className="admin-lead-time">{formatTime(item.createdAt)}</p>
      </header>
      <div className="admin-lead-grid">
        <p><strong>微信：</strong>{displayValue(item.wechat)}</p>
        <p><strong>地区：</strong>{displayValue(item.location)}</p>
        <p><strong>年龄：</strong>{displayValue(item.age)}</p>
        <p><strong>学历：</strong>{displayValue(item.education || summary.education || answers.education)}</p>
        <p><strong>职业：</strong>{displayValue(item.job || summary.job || answers.job)}</p>
        <p><strong>路径：</strong>{displayValue(summary.subTypeLabel) !== '-' ? displayValue(summary.subTypeLabel) : formatWorkSubType(item.subType || summary.subType)}</p>
        <p><strong>24个月材料：</strong>{displayValue(answers.materials_24m)}</p>
        <p><strong>材料明细：</strong>{displayValue(answers.materials_detail)}</p>
        <p><strong>证书：</strong>{displayValue(answers.certificate)}</p>
        <p><strong>拒签史：</strong>{displayValue(answers.refusal_history)}</p>
        <p><strong>拒签原因：</strong>{refusalReason}</p>
        <p><strong>犯罪记录：</strong>{displayValue(answers.criminal_history)}</p>
        <p><strong>评分：</strong>{displayValue(item.score || summary.score)}</p>
        <p><strong>风险：</strong><span className={getRiskToneClass(riskLevel)}>{riskLevel}</span></p>
        <p><strong>可行性：</strong><span className={getFeasibilityToneClass(feasibility)}>{feasibility}</span></p>
        <p className="admin-advice admin-advice--base"><strong>基础建议：</strong>{displayValue(item.reply)}</p>
        <p className="admin-advice admin-advice--ai"><strong>AI优化建议：</strong>{displayValue(item.aiReply)}</p>
      </div>
      <details className="admin-lead-details">
        <summary>查看原始 answers / summary</summary>
        <pre>
          {JSON.stringify(
            {
              chatbotResult: buildChatbotResult(item),
              answers: item.answers || {},
              summary,
            },
            null,
            2,
          )}
        </pre>
      </details>
    </article>
  )
}

function StudentVisaCard({ item }) {
  const answers = item.answers || {}
  const summary = item.summary || {}
  return (
    <article className="admin-lead-card">
      <header className="admin-lead-header">
        <h3 className="admin-lead-title">微信号：{displayValue(item.wechat)}</h3>
        <p className="admin-lead-time">{formatTime(item.createdAt)}</p>
      </header>
      <div className="admin-lead-grid">
        <p><strong>微信：</strong>{displayValue(item.wechat)}</p>
        <p><strong>当前所在地：</strong>{displayValue(item.location || summary.location || answers.student_location)}</p>
        <p><strong>年龄：</strong>{displayValue(item.age || answers.student_age)}</p>
        <p><strong>最高学历：</strong>{displayValue(item.highestEducation || summary.highestEducation || answers.student_highest_education)}</p>
        <p><strong>目标学历：</strong>{displayValue(item.schoolLevel || summary.schoolLevel || answers.student_school_level)}</p>
        <p><strong>申请专业：</strong>{displayValue(item.major || summary.major || answers.student_major)}</p>
        <p><strong>英语成绩：</strong>{displayValue(answers.student_english)}</p>
        <p><strong>资产证明：</strong>{displayValue(item.fundsProof || summary.fundsProof || answers.student_funds_proof)}</p>
        <p><strong>拒签史：</strong>{displayValue(answers.student_refusal_history)}</p>
        <p><strong>犯罪记录：</strong>{displayValue(answers.student_criminal_history)}</p>
        <p><strong>推荐路径：</strong>{displayValue(summary.recommendedPathLabel) !== '-' ? displayValue(summary.recommendedPathLabel) : formatRecommendedPath(item.recommendedPath || summary.recommendedPath)}</p>
        <p className="admin-advice admin-advice--base"><strong>基础建议：</strong>{displayValue(item.reply)}</p>
        <p className="admin-advice admin-advice--ai"><strong>AI优化建议：</strong>{displayValue(item.aiReply)}</p>
      </div>
      <details className="admin-lead-details">
        <summary>查看原始 answers / summary</summary>
        <pre>
          {JSON.stringify(
            {
              chatbotResult: buildChatbotResult(item),
              answers: item.answers || {},
              summary,
            },
            null,
            2,
          )}
        </pre>
      </details>
    </article>
  )
}

function yesNoDetected(value) {
  if (value === true || value === 'true' || value === 1) return '有'
  if (value === false || value === 'false' || value === 0) return '无'
  if (value == null || value === '') return '-'
  return String(value)
}

function VisitorVisaCard({ item }) {
  const answers = item.answers || {}
  const summary = item.summary || {}
  const feasibility = displayValue(summary.feasibility || item.feasibility)
  const riskLevel = displayValue(summary.riskLevel || item.riskLevel)
  const criminalHistory = displayValue(answers.visitor_criminal_history)
  const criminalReason = displayValue(summary.criminalReason)

  const bankProof = displayValue(item.bankProof || answers.visitor_bank_proof)
  const depositProof = displayValue(item.depositProof || answers.visitor_deposit_proof)
  const assetsProof = displayValue(
    item.assetsProof || answers.visitor_assets_proof || summary.assetsProof,
  )
  const bankDetected = yesNoDetected(
    item.bankProofDetected ?? summary.bankProofDetected,
  )
  const depositDetected = yesNoDetected(
    item.depositProofDetected ?? summary.depositProofDetected,
  )
  const assetsDetected = yesNoDetected(
    item.assetsProofDetected ?? summary.assetsProofDetected,
  )

  return (
    <article className="admin-lead-card">
      <header className="admin-lead-header">
        <h3 className="admin-lead-title">微信号：{displayValue(item.wechat)}</h3>
        <p className="admin-lead-time">{formatTime(item.createdAt)}</p>
      </header>
      <div className="admin-lead-grid">
        <p><strong>微信：</strong>{displayValue(item.wechat)}</p>
        <p><strong>地区：</strong>{displayValue(item.location || summary.location)}</p>
        <p><strong>银行流水/工资：</strong>{bankProof}</p>
        <p><strong>流水是否有：</strong>{bankDetected}</p>
        <p><strong>存款证明：</strong>{depositProof}</p>
        <p><strong>存款是否有：</strong>{depositDetected}</p>
        <p><strong>资产（房车）：</strong>{assetsProof}</p>
        <p><strong>资产是否有：</strong>{assetsDetected}</p>
        <p><strong>拒签史：</strong>{displayValue(summary.refusal)}</p>
        <p><strong>拒签原因：</strong>{displayValue(summary.refusalReason)}</p>
        <p><strong>犯罪记录：</strong>{criminalHistory}</p>
        <p><strong>犯罪原因：</strong>{criminalReason}</p>
        <p><strong>当前所在地：</strong>{displayValue(answers.visitor_location)}</p>
        <p><strong>评分：</strong>{displayValue(summary.score || item.score)}</p>
        <p><strong>风险：</strong><span className={getRiskToneClass(riskLevel)}>{riskLevel}</span></p>
        <p><strong>可行性：</strong><span className={getFeasibilityToneClass(feasibility)}>{feasibility}</span></p>
        <p className="admin-advice admin-advice--base"><strong>基础建议：</strong>{displayValue(item.reply)}</p>
        <p className="admin-advice admin-advice--ai"><strong>AI优化建议：</strong>{displayValue(item.aiReply)}</p>
      </div>
      <details className="admin-lead-details">
        <summary>查看原始 answers / summary</summary>
        <pre>
          {JSON.stringify(
            {
              chatbotResult: buildChatbotResult(item),
              answers: item.answers || {},
              summary,
            },
            null,
            2,
          )}
        </pre>
      </details>
    </article>
  )
}

function renderCard(intent, item) {
  if (intent === 'work_visa') return <WorkVisaCard key={item.sessionId} item={item} />
  if (intent === 'student_visa') return <StudentVisaCard key={item.sessionId} item={item} />
  return <VisitorVisaCard key={item.sessionId} item={item} />
}

function SurveyCard({ item }) {
  return (
    <article className="admin-lead-card">
      <header className="admin-lead-header">
        <h3 className="admin-lead-title">姓名：{displayValue(item.name)}</h3>
        <p className="admin-lead-time">{formatTime(item.createdAt)}</p>
      </header>
      <div className="admin-lead-grid">
        <p><strong>姓名：</strong>{displayValue(item.name)}</p>
        <p><strong>邮箱：</strong>{displayValue(item.email)}</p>
        <p><strong>微信号：</strong>{displayValue(item.phone)}</p>
        <p><strong>业务：</strong>{displayValue(item.service)}</p>
        <p><strong>来源：</strong>{displayValue(item.source)}</p>
        <p><strong>时间：</strong>{formatTime(item.createdAt)}</p>
        <p className="admin-advice admin-advice--base"><strong>留言：</strong>{displayValue(item.message)}</p>
      </div>
    </article>
  )
}

function groupReferralsByPromoter(items) {
  const groups = new Map()

  items.forEach((item) => {
    if (Array.isArray(item.referrals)) {
      const key =
        item.promoterProfileId ||
        item.promoterOwnerSub ||
        item.promoterEmail ||
        item.referralCode ||
        'unknown-promoter'

      groups.set(key, {
        id: key,
        promoterUsername: item.promoterUsername,
        promoterEmail: item.promoterEmail,
        referrals: item.referrals,
      })
      return
    }

    const key =
      item.promoterProfileId ||
      item.promoterOwnerSub ||
      item.promoterEmail ||
      item.referralCode ||
      'unknown-promoter'

    if (!groups.has(key)) {
      groups.set(key, {
        id: key,
        promoterUsername: item.promoterUsername,
        promoterEmail: item.promoterEmail,
        referrals: [],
      })
    }

    const group = groups.get(key)
    if (!group.promoterUsername && item.promoterUsername) {
      group.promoterUsername = item.promoterUsername
    }
    if (!group.promoterEmail && item.promoterEmail) {
      group.promoterEmail = item.promoterEmail
    }

    if (item.type !== 'promoter') {
      group.referrals.push(item)
    }
  })

  return Array.from(groups.values())
}

function ReferralGroupCard({ group }) {
  return (
    <article className="admin-lead-card admin-referral-card">
      <header className="admin-lead-header">
        <div>
          <h3 className="admin-lead-title">推荐人：{displayValue(group.promoterUsername)}</h3>
          <p className="admin-referral-email">推荐人邮箱：{displayValue(group.promoterEmail)}</p>
        </div>
        <p className="admin-lead-time">被推荐人数：{group.referrals.length}</p>
      </header>
      <div className="admin-referral-list">
        {group.referrals.length === 0 ? (
          <p className="admin-referral-empty">暂无绑定的被推荐人。</p>
        ) : group.referrals.map((item) => (
          <div
            className="admin-referral-row"
            key={item.referralId || `${item.referredProfileId}-${item.createdAt}`}
          >
            <p><strong>被推荐人：</strong>{displayValue(item.referredUsername)}</p>
            <p><strong>被推荐人邮箱：</strong>{displayValue(item.referredEmail)}</p>
          </div>
        ))}
      </div>
    </article>
  )
}

const visaReviewQuestionGroups = [
  {
    title: '签证信息',
    group: 'visa',
    items: [
      { key: 'hadNzVisa', label: '是否确认过新西兰签证？' },
      { key: 'clientNumber', label: '如果是“是”，请提供之前签证客户号码 Client number。' },
      { key: 'visaFileNote', label: '如果是“是”，请提供之前签证留底 PDF 文件说明。' },
      { key: 'expectedStay', label: '预计新西兰停留时间？' },
    ],
  },
  {
    title: '新西兰签证申请医疗信息确认',
    group: 'medical',
    items: [
      { key: 'tb', label: '您是否患有结核病（TB）？' },
      { key: 'dialysis', label: '您在新西兰停留期间是否需要进行肾透析？' },
      { key: 'hospitalCare', label: '您是否有需要或可能需要在新西兰接受医院或专科治疗的医疗状况？' },
      { key: 'longTermCare', label: '您在新西兰停留期间是否需要或可能需要接受长期护理？' },
      { key: 'plannedStay', label: '您计划在新西兰停留多久？' },
      { key: 'previousMedical', label: '您之前是否为新西兰签证申请接受过体检？' },
      { key: 'currentMedical', label: '您是否已经为这次签证申请接受了体检？' },
      { key: 'medicalNumber', label: '如果已经体检，请提供体检编号（N000）。' },
      { key: 'xray36Months', label: '您最近的一次体检是否包括在过去36个月内拍摄的胸部X光片？' },
      { key: 'healthWorse', label: '自那次体检之后，您的健康状况是否有恶化？' },
    ],
  },
  {
    title: '道德品质确认',
    group: 'character',
    items: [
      { key: 'convicted', label: '您是否曾因任何罪行被定罪，包括任何交通违法行为？' },
      { key: 'underInvestigation', label: '您目前是否正在接受调查、被通缉、被传唤问话，或在任何国家（包括新西兰）面临指控？' },
      { key: 'deported', label: '您是否曾在任何国家被驱逐、遣返、拒绝入境或被要求离境？' },
      { key: 'visaDeclinedOutsideNz', label: '您是否曾被除新西兰以外的任何国家拒发签证或许可？' },
      { key: 'visaDeclinedReason', label: '拒签具体情况（国家、时间、签证类型及原因）', multiline: true },
      { key: 'livedFiveYears', label: '自17岁起，您是否曾在其他任何国家连续居住5年或以上？' },
      { key: 'submittedPoliceCert', label: '您是否在之前的新西兰签证申请中提交过该国的无犯罪证明？' },
      { key: 'policeCertWithin24Months', label: '该无犯罪证明是否是在过去24个月内签发的？' },
      { key: 'intelligenceOrLaw', label: '您是否曾与任何情报机构、组织或执法机构有过关联？' },
      { key: 'violentGroup', label: '您是否曾与任何曾使用或宣扬暴力、或以侵犯人权方式来实现其目标的组织或团体有过关联？' },
      { key: 'humanRights', label: '您是否曾经实施、参与或涉及战争罪、反人类罪或侵犯人权的行为？' },
    ],
  },
  {
    title: '其他相关问题',
    group: 'other',
    items: [
      { key: 'localContact', label: '是否有本地联系人（家人或者朋友）？' },
      { key: 'localContactDetail', label: '如有本地联系人，请填写姓名、生日、地址及电话。' },
      { key: 'employerRelative', label: '雇主是否为您的直系亲属，或是否曾在之前任何签证申请中向移民局提供过其姓名？' },
      { key: 'sponsorFamilyFuture', label: '未来是否有担保小孩和配偶的需要（如适用）？' },
      { key: 'militaryHistory', label: '是否有任何兵役历史？' },
      { key: 'militaryDetail', label: '如有兵役历史，请提供开始和结束时间、部队番号、军衔、具体职位、上级领导名称，并说明退伍证情况。' },
      { key: 'coApplicants', label: '如有其他人随行或一同申请，请在此提供另外申请人姓名，并另行提供其个人信息表格。' },
      { key: 'applicationRequest', label: '请简要说明您想申请什么签证，以及希望我们协助完成什么评估或服务。' },
      { key: 'declarationName', label: '本人确认签字姓名。' },
      { key: 'declarationDate', label: '本人确认日期。' },
    ],
  },
]

function AdminVisaEditInput({ value, onChange, textarea = false }) {
  const Tag = textarea ? 'textarea' : 'input'
  return (
    <Tag
      className="admin-visa-edit-input"
      value={value || ''}
      onChange={(e) => onChange(e.target.value)}
      rows={textarea ? 3 : undefined}
    />
  )
}

function AdminVisaSummaryRow({ label, value, isEditing, onChange, multiline = false }) {
  return (
    <div className={`visa-summary-row${multiline ? ' visa-summary-row--multiline' : ''}`}>
      <span>{label}</span>
      <strong>
        {isEditing ? (
          <AdminVisaEditInput value={value} onChange={onChange} textarea={multiline || String(value || '').length > 36} />
        ) : (
          value || '未填写'
        )}
      </strong>
    </div>
  )
}

function AdminVisaSummaryTable({ title, rows = [], columns, isEditing, onListChange }) {
  return (
    <section className="visa-print-section">
      <h3>{title}</h3>
      <table>
        <thead>
          <tr>
            {columns.map((col) => (
              <th key={col.key}>{col.label}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {(rows.length ? rows : [{}]).map((row, index) => (
            <tr key={index}>
              {columns.map((col) => (
                <td key={col.key}>
                  {isEditing ? (
                    <AdminVisaEditInput
                      value={row[col.key] || ''}
                      onChange={(value) => onListChange(index, col.key, value)}
                      textarea={col.key === 'address' || col.key === 'proof'}
                    />
                  ) : (
                    row[col.key] || ''
                  )}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  )
}

function AdminVisaPersonalInfo({ data = {}, isEditing, onFieldChange }) {
  const value = (key) => data[key] || '未填写'
  const renderValue = (key, options = {}) => (
    isEditing ? (
      <AdminVisaEditInput
        value={data[key] || ''}
        onChange={(nextValue) => onFieldChange('personal', key, nextValue)}
        textarea={options.textarea}
      />
    ) : (
      value(key)
    )
  )

  return (
    <section className="visa-print-section">
      <h3>个人信息</h3>
      <div className="visa-personal-table">
        <div className="visa-personal-label">姓名</div>
        <div className="visa-personal-value">{renderValue('name')}</div>
        <div className="visa-personal-label">护照号码</div>
        <div className="visa-personal-value">{renderValue('passportNo')}</div>
        <div className="visa-personal-label">出生日期</div>
        <div className="visa-personal-value">{renderValue('birthday')}</div>

        <div className="visa-personal-label">护照颁发时间</div>
        <div className="visa-personal-value">{renderValue('passportIssueDate')}</div>
        <div className="visa-personal-label">护照到期时间</div>
        <div className="visa-personal-value">{renderValue('passportExpiryDate')}</div>
        <div className="visa-personal-label">身份证号码</div>
        <div className="visa-personal-value">{renderValue('idNo')}</div>

        <div className="visa-personal-label">手机号码</div>
        <div className="visa-personal-value">{renderValue('phone')}</div>
        <div className="visa-personal-label">婚姻状态</div>
        <div className="visa-personal-value">{renderValue('maritalStatus')}</div>
        <div className="visa-personal-label">性别</div>
        <div className="visa-personal-value">{renderValue('gender')}</div>

        <div className="visa-personal-label">电子邮箱</div>
        <div className="visa-personal-value">{renderValue('email')}</div>
        <div className="visa-personal-label">出生地（按户口本填写）</div>
        <div className="visa-personal-value visa-personal-value--wide">{renderValue('birthplace')}</div>

        <div className="visa-personal-label visa-personal-label--address">
          现居住地址<br />（新西兰地址，如适用）
        </div>
        <div className="visa-personal-value visa-personal-value--address">{renderValue('nzAddress', { textarea: true })}</div>

        <div className="visa-personal-label">最后一次中国居住地址</div>
        <div className="visa-personal-value visa-personal-value--address">{renderValue('chinaAddress', { textarea: true })}</div>
      </div>
    </section>
  )
}

function AdminVisaFormPreview({ formData = {}, isEditing, onFieldChange, onListChange }) {
  return (
    <div className="visa-print-area admin-visa-print-area">
      <h2>签证个人信息表</h2>
      <AdminVisaPersonalInfo data={formData.personal} isEditing={isEditing} onFieldChange={onFieldChange} />
      <AdminVisaSummaryTable title="当前工作" rows={formData.currentWork} columns={[{ key: 'from', label: '从' }, { key: 'to', label: '到' }, { key: 'company', label: '单位' }, { key: 'position', label: '职位' }, { key: 'address', label: '地址' }, { key: 'supervisor', label: '上司' }, { key: 'proof', label: '社保/流水' }]} isEditing={isEditing} onListChange={(index, key, value) => onListChange('currentWork', index, key, value)} />
      <AdminVisaSummaryTable title="过去10年工作经验" rows={formData.pastWork} columns={[{ key: 'from', label: '从' }, { key: 'to', label: '到' }, { key: 'company', label: '单位' }, { key: 'position', label: '职位' }, { key: 'address', label: '地址' }, { key: 'supervisor', label: '上司' }, { key: 'proof', label: '社保/流水' }]} isEditing={isEditing} onListChange={(index, key, value) => onListChange('pastWork', index, key, value)} />
      <AdminVisaSummaryTable title="教育经历" rows={formData.education} columns={[{ key: 'from', label: '从' }, { key: 'to', label: '到' }, { key: 'school', label: '学校' }, { key: 'major', label: '专业' }, { key: 'degree', label: '学历' }]} isEditing={isEditing} onListChange={(index, key, value) => onListChange('education', index, key, value)} />
      <AdminVisaSummaryTable title="证书" rows={formData.certificates} columns={[{ key: 'date', label: '发证时间' }, { key: 'name', label: '证书名称' }, { key: 'authority', label: '发证机构' }]} isEditing={isEditing} onListChange={(index, key, value) => onListChange('certificates', index, key, value)} />
      <section className="visa-print-section">
        <h3>配偶</h3>
        <div className="visa-summary-grid">
          {[
            ['name', '姓名'],
            ['pinyin', '姓名拼音'],
            ['relation', '亲属关系'],
            ['birthday', '出生日期'],
            ['country', '现居住国家'],
            ['occupation', '职业'],
            ['maritalStatus', '婚姻状态'],
            ['birthplace', '出生地'],
            ['passportNote', '护照情况说明'],
          ].map(([key, label]) => (
            <AdminVisaSummaryRow
              key={key}
              label={label}
              value={formData.spouse?.[key]}
              isEditing={isEditing}
              onChange={(value) => onFieldChange('spouse', key, value)}
            />
          ))}
        </div>
      </section>
      <AdminVisaSummaryTable title="父母" rows={formData.parents} columns={[{ key: 'name', label: '姓名' }, { key: 'pinyin', label: '拼音' }, { key: 'relation', label: '关系' }, { key: 'birthday', label: '生日' }, { key: 'country', label: '居住国家' }, { key: 'occupation', label: '职业' }]} isEditing={isEditing} onListChange={(index, key, value) => onListChange('parents', index, key, value)} />
      <AdminVisaSummaryTable title="子女" rows={formData.children} columns={[{ key: 'name', label: '姓名' }, { key: 'pinyin', label: '拼音' }, { key: 'relation', label: '关系' }, { key: 'birthday', label: '生日' }, { key: 'country', label: '居住国家' }, { key: 'occupation', label: '职业' }, { key: 'maritalStatus', label: '婚姻' }]} isEditing={isEditing} onListChange={(index, key, value) => onListChange('children', index, key, value)} />
      <AdminVisaSummaryTable title="兄弟姐妹" rows={formData.siblings} columns={[{ key: 'name', label: '姓名' }, { key: 'pinyin', label: '拼音' }, { key: 'relation', label: '关系' }, { key: 'birthday', label: '生日' }, { key: 'country', label: '居住国家' }, { key: 'occupation', label: '职业' }, { key: 'maritalStatus', label: '婚姻' }]} isEditing={isEditing} onListChange={(index, key, value) => onListChange('siblings', index, key, value)} />
      <AdminVisaSummaryTable title="海外出入境记录" rows={formData.travel} columns={[{ key: 'departure', label: '出境' }, { key: 'returnDate', label: '回国' }, { key: 'country', label: '国家' }, { key: 'airport', label: '机场' }, { key: 'purpose', label: '事由' }]} isEditing={isEditing} onListChange={(index, key, value) => onListChange('travel', index, key, value)} />
      {visaReviewQuestionGroups.map((questionGroup) => (
        <section className="visa-print-section" key={questionGroup.title}>
          <h3>{questionGroup.title}</h3>
          <div className="visa-summary-grid visa-summary-grid--questions">
            {questionGroup.items.map((question) => (
              <AdminVisaSummaryRow
                key={`${questionGroup.group}.${question.key}`}
                label={question.label}
                value={formData[questionGroup.group]?.[question.key]}
                multiline={question.multiline}
                isEditing={isEditing}
                onChange={(value) => onFieldChange(questionGroup.group, question.key, value)}
              />
            ))}
          </div>
        </section>
      ))}
    </div>
  )
}

function getVisaProfileClientName(item) {
  return item.clientName || item.formData?.personal?.name
}

function isVisaClientProfile(item) {
  const clientName = getVisaProfileClientName(item)
  const formData = item.formData && typeof item.formData === 'object' ? item.formData : {}
  const hasFormData = Object.keys(formData).length > 0
  const hasProgress = Number(item.completionPercent || 0) > 0 || Number(item.activeStep || 0) > 0
  const hasDocuments = Array.isArray(item.documents) && item.documents.length > 0

  return Boolean(clientName) || hasFormData || hasProgress || hasDocuments
}

function VisaProfileCard({ item, onDeleted, onOpen, authToken }) {
  const [deleteStatus, setDeleteStatus] = useState('idle')
  const clientName = getVisaProfileClientName(item)

  const deleteProfile = async () => {
    const confirmed = window.confirm(`确认删除 ${displayValue(clientName)} 的客户签证材料吗？删除后无法恢复。`)
    if (!confirmed) return

    setDeleteStatus('deleting')
    try {
      const res = await fetch(DELETE_VISA_PROFILE_URL, {
        method: 'POST',
        headers: makePlainJsonHeaders(),
        body: JSON.stringify({
          profileId: item.profileId,
        }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok || data?.ok === false) {
        throw new Error(data?.message || data?.error || `HTTP ${res.status}`)
      }
      onDeleted(item.profileId)
    } catch (e) {
      setDeleteStatus('idle')
      window.alert(`删除失败：${e instanceof Error ? e.message : String(e)}`)
    }
  }

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault()
      onOpen(item)
    }
  }

  return (
    <article
      className="admin-lead-card admin-visa-profile-card"
      role="button"
      tabIndex={0}
      onClick={() => onOpen(item)}
      onKeyDown={handleKeyDown}
    >
      <header className="admin-lead-header">
        <h3 className="admin-lead-title">姓名：{displayValue(clientName)}</h3>
        <div className="admin-visa-card-tools">
          <p className="admin-lead-time">{formatTime(item.updatedAt || item.createdAt)}</p>
          <button
            type="button"
            className="admin-delete-btn"
            onKeyDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation()
              void deleteProfile()
            }}
            disabled={deleteStatus === 'deleting'}
          >
            {deleteStatus === 'deleting' ? '删除中...' : '删除'}
          </button>
        </div>
      </header>
      <div className="admin-visa-profile-summary">
        <p><strong>完成度：</strong>{displayValue(item.completionPercent)}%</p>
        <p><strong>更新时间：</strong>{formatTime(item.updatedAt)}</p>
      </div>
      <p className="admin-visa-profile-open">进入客户页面</p>
    </article>
  )
}

function VisaProfileDetail({ item, onBack, onDeleted, authToken }) {
  const cloneFormData = (value) => JSON.parse(JSON.stringify(value || {}))
  const [currentItem, setCurrentItem] = useState(item)
  const [draftFormData, setDraftFormData] = useState(() => cloneFormData(item.formData))
  const [isEditing, setIsEditing] = useState(false)
  const [updateStatus, setUpdateStatus] = useState('idle')
  const [updateError, setUpdateError] = useState('')
  const [deleteStatus, setDeleteStatus] = useState('idle')
  const [activeSection, setActiveSection] = useState('visaInfo')

  const formData = isEditing ? draftFormData : currentItem.formData || {}
  const personal = formData.personal || {}
  const clientName = currentItem.clientName || personal.name

  const updateDraftField = (group, key, value) => {
    setDraftFormData((prev) => ({
      ...prev,
      [group]: {
        ...(prev[group] || {}),
        [key]: value,
      },
    }))
  }

  const updateDraftListField = (group, index, key, value) => {
    setDraftFormData((prev) => {
      const rows = Array.isArray(prev[group]) && prev[group].length ? prev[group] : [{}]
      return {
        ...prev,
        [group]: rows.map((row, rowIndex) =>
          rowIndex === index ? { ...row, [key]: value } : row,
        ),
      }
    })
  }

  const startEditing = () => {
    setDraftFormData(cloneFormData(currentItem.formData))
    setUpdateError('')
    setUpdateStatus('idle')
    setIsEditing(true)
  }

  const cancelEditing = () => {
    setDraftFormData(cloneFormData(currentItem.formData))
    setUpdateError('')
    setUpdateStatus('idle')
    setIsEditing(false)
  }

  const saveUpdate = async () => {
    setUpdateStatus('saving')
    setUpdateError('')
    try {
      const res = await fetch(UPDATE_VISA_PROFILE_URL, {
        method: 'POST',
        headers: makePlainJsonHeaders(),
        body: JSON.stringify({
          profileId: currentItem.profileId,
          status: currentItem.status || 'draft',
          activeStep: currentItem.activeStep || 0,
          formData: draftFormData,
        }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok || data?.ok === false) {
        throw new Error(data?.message || data?.error || `HTTP ${res.status}`)
      }
      const nextItem = data?.item || {
        ...currentItem,
        formData: draftFormData,
        updatedAt: new Date().toISOString(),
      }
      setCurrentItem({
        ...nextItem,
        materials: nextItem.materials || currentItem.materials,
      })
      setDraftFormData(cloneFormData(nextItem.formData))
      setIsEditing(false)
      setUpdateStatus('saved')
    } catch (e) {
      setUpdateStatus('error')
      setUpdateError(e instanceof Error ? e.message : String(e))
    }
  }

  const deleteProfile = async () => {
    const confirmed = window.confirm(`确认删除 ${displayValue(clientName)} 的客户签证材料吗？删除后无法恢复。`)
    if (!confirmed) return

    setDeleteStatus('deleting')
    try {
      const res = await fetch(DELETE_VISA_PROFILE_URL, {
        method: 'POST',
        headers: makePlainJsonHeaders(),
        body: JSON.stringify({
          profileId: currentItem.profileId,
        }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok || data?.ok === false) {
        throw new Error(data?.message || data?.error || `HTTP ${res.status}`)
      }
      onDeleted(currentItem.profileId)
    } catch (e) {
      setDeleteStatus('idle')
      window.alert(`删除失败：${e instanceof Error ? e.message : String(e)}`)
    }
  }

  return (
    <section className="admin-client-detail">
      <button type="button" className="admin-back-btn" onClick={onBack}>
        返回客户列表
      </button>
      <div className="admin-client-detail-head">
        <div>
          <p className="admin-client-eyebrow">客户签证材料</p>
          <h2>客户：{displayValue(clientName)}</h2>
        </div>
        <div className="admin-visa-card-tools">
          <p className="admin-lead-time">{formatTime(currentItem.updatedAt || currentItem.createdAt)}</p>
          <button
            type="button"
            className="admin-delete-btn"
            onClick={() => void deleteProfile()}
            disabled={deleteStatus === 'deleting'}
          >
            {deleteStatus === 'deleting' ? '删除中...' : '删除'}
          </button>
        </div>
      </div>
      <div className="admin-visa-profile-summary admin-client-detail-summary">
        <p><strong>完成度：</strong>{displayValue(currentItem.completionPercent)}%</p>
        <p><strong>更新时间：</strong>{formatTime(currentItem.updatedAt)}</p>
      </div>
      <nav className="admin-tabs admin-client-tabs" aria-label="客户材料板块">
        <button
          type="button"
          className={`admin-tab-btn${activeSection === 'visaInfo' ? ' active' : ''}`}
          onClick={() => setActiveSection('visaInfo')}
        >
          签证信息表
        </button>
        <button
          type="button"
          className={`admin-tab-btn${activeSection === 'documents' ? ' active' : ''}`}
          onClick={() => setActiveSection('documents')}
        >
          材料
        </button>
      </nav>

      {activeSection === 'visaInfo' ? (
        <section className="admin-client-panel">
          <header className="admin-client-panel-head">
            <h3>签证信息表</h3>
          </header>
        <div className="admin-visa-edit-actions">
          {!isEditing ? (
            <button type="button" className="admin-auth-btn" onClick={startEditing}>
              更新信息
            </button>
          ) : (
            <>
              <button
                type="button"
                className="admin-auth-btn"
                onClick={() => void saveUpdate()}
                disabled={updateStatus === 'saving'}
              >
                {updateStatus === 'saving' ? '更新中...' : '更新到后台'}
              </button>
              <button
                type="button"
                className="admin-tab-btn"
                onClick={cancelEditing}
                disabled={updateStatus === 'saving'}
              >
                取消
              </button>
            </>
          )}
          {updateStatus === 'saved' && <span className="admin-visa-update-success">已更新</span>}
          {updateStatus === 'error' && <span className="admin-visa-update-error">更新失败：{updateError}</span>}
        </div>
        <div className="admin-lead-grid">
          <p><strong>Profile ID：</strong>{displayValue(currentItem.profileId)}</p>
          <p><strong>创建时间：</strong>{formatTime(currentItem.createdAt)}</p>
        </div>
        <AdminVisaFormPreview
          formData={formData}
          isEditing={isEditing}
          onFieldChange={updateDraftField}
          onListChange={updateDraftListField}
        />
        </section>
      ) : (
        <VisaPortalMaterialsPage
          embedded
          adminProfileId={currentItem.profileId}
          adminClientName={displayValue(clientName)}
          adminMaterials={currentItem.materials}
        />
      )}
    </section>
  )
}

function AdminPage() {
  const navigate = useNavigate()
  const [adminAuth, setAdminAuth] = useState({
    loading: true,
    signedIn: false,
    authorized: false,
    username: '',
    token: '',
  })
  const [activeView, setActiveView] = useState('visaProfiles')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [activeTab, setActiveTab] = useState('work_visa')
  const [grouped, setGrouped] = useState({
    work_visa: [],
    student_visa: [],
    visitor_visa: [],
  })
  const [counts, setCounts] = useState({
    work_visa: 0,
    student_visa: 0,
    visitor_visa: 0,
  })
  const [surveyItems, setSurveyItems] = useState([])
  const [surveyLastKey, setSurveyLastKey] = useState(null)
  const [surveyLoading, setSurveyLoading] = useState(false)
  const [surveyError, setSurveyError] = useState('')
  const [surveyLoaded, setSurveyLoaded] = useState(false)
  const [surveyPage, setSurveyPage] = useState(1)
  const [visaProfileItems, setVisaProfileItems] = useState([])
  const [visaProfilesLoading, setVisaProfilesLoading] = useState(false)
  const [visaProfilesError, setVisaProfilesError] = useState('')
  const [visaProfilesLoaded, setVisaProfilesLoaded] = useState(false)
  const [selectedVisaProfile, setSelectedVisaProfile] = useState(null)
  const [referralItems, setReferralItems] = useState([])
  const [referralsLoading, setReferralsLoading] = useState(false)
  const [referralsError, setReferralsError] = useState('')
  const [referralsLoaded, setReferralsLoaded] = useState(false)
  const canManageVisaProfiles = adminAuth.authorized
  const groupedReferralItems = useMemo(() => groupReferralsByPromoter(referralItems), [referralItems])

  useEffect(() => {
    let cancelled = false

    getCurrentCognitoSession()
      .then((session) => {
        if (cancelled) return
        const idToken = session.getIdToken()
        const payload = idToken.decodePayload()
        setAdminAuth({
          loading: false,
          signedIn: true,
          authorized: getCognitoGroups(payload).includes('admin'),
          username: payload['cognito:username'] || payload.email || '管理员',
          token: idToken.getJwtToken(),
        })
      })
      .catch(() => {
        if (cancelled) return
        setAdminAuth({
          loading: false,
          signedIn: false,
          authorized: false,
          username: '',
          token: '',
        })
      })

    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    if (!adminAuth.signedIn) return
    const run = async () => {
      setLoading(true)
      setError('')
      try {
        const res = await fetch(SHOW_ALL_ANSWER_URL)
        const data = await res.json()
        if (!res.ok || data?.ok !== true) {
          throw new Error(data?.detail || data?.error || `HTTP ${res.status}`)
        }
        setGrouped({
          work_visa: data?.grouped?.work_visa || [],
          student_visa: data?.grouped?.student_visa || [],
          visitor_visa: data?.grouped?.visitor_visa || [],
        })
        setCounts({
          work_visa: data?.counts?.work_visa || 0,
          student_visa: data?.counts?.student_visa || 0,
          visitor_visa: data?.counts?.visitor_visa || 0,
        })
      } catch (e) {
        setError(e instanceof Error ? e.message : String(e))
      } finally {
        setLoading(false)
      }
    }
    void run()
  }, [adminAuth.signedIn])

  const loadSurvey = async (lastKey = null, append = false) => {
    setSurveyLoading(true)
    setSurveyError('')
    try {
      const url = new URL(SHOW_SURVEY_URL)
      if (lastKey && typeof lastKey === 'object') {
        url.searchParams.set('lastKey', JSON.stringify(lastKey))
      }
      const res = await fetch(url.toString())
      const data = await res.json()
      if (!res.ok) {
        throw new Error(data?.detail || data?.error || `HTTP ${res.status}`)
      }
      const nextItems = Array.isArray(data) ? data : Array.isArray(data?.items) ? data.items : []
      const nextKey =
        !Array.isArray(data) &&
        data?.lastKey &&
        typeof data.lastKey === 'object' &&
        Object.keys(data.lastKey).length > 0
          ? data.lastKey
          : null
      setSurveyItems((prev) => (append ? [...prev, ...nextItems] : nextItems))
      setSurveyLastKey(nextKey)
      setSurveyLoaded(true)
      if (!append) setSurveyPage(1)
    } catch (e) {
      setSurveyError(e instanceof Error ? e.message : String(e))
    } finally {
      setSurveyLoading(false)
    }
  }

  useEffect(() => {
    if (!adminAuth.signedIn || activeView !== 'survey' || surveyLoaded) return
    void loadSurvey(null, false)
  }, [adminAuth.signedIn, activeView, surveyLoaded])

  const loadVisaProfiles = async () => {
    setVisaProfilesLoading(true)
    setVisaProfilesError('')
    try {
      const res = await fetch(SHOW_VISA_PROFILES_URL)
      const data = await res.json()
      if (!res.ok || data?.ok !== true) {
        throw new Error(data?.detail || data?.error || data?.message || `HTTP ${res.status}`)
      }
      const nextItems = Array.isArray(data?.items) ? data.items : []
      setVisaProfileItems(nextItems)
      setVisaProfilesLoaded(true)
    } catch (e) {
      setVisaProfilesError(e instanceof Error ? e.message : String(e))
    } finally {
      setVisaProfilesLoading(false)
    }
  }

  useEffect(() => {
    if (!canManageVisaProfiles || activeView !== 'visaProfiles' || visaProfilesLoaded) return
    void loadVisaProfiles()
  }, [canManageVisaProfiles, activeView, visaProfilesLoaded])

  const loadReferrals = async () => {
    setReferralsLoading(true)
    setReferralsError('')
    try {
      if (!SHOW_REFERRALS_URL) {
        setReferralItems([])
        setReferralsLoaded(true)
        return
      }

      const res = await fetch(SHOW_REFERRALS_URL, {
        headers: makeAuthHeaders(adminAuth.token),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok || data?.ok === false) {
        throw new Error(data?.detail || data?.error || data?.message || `HTTP ${res.status}`)
      }
      const nextItems = Array.isArray(data?.items) ? data.items : Array.isArray(data) ? data : []
      setReferralItems(nextItems)
      setReferralsLoaded(true)
    } catch (e) {
      setReferralsError(e instanceof Error ? e.message : String(e))
    } finally {
      setReferralsLoading(false)
    }
  }

  useEffect(() => {
    if (!canManageVisaProfiles || activeView !== 'referrals' || referralsLoaded) return
    void loadReferrals()
  }, [canManageVisaProfiles, activeView, referralsLoaded])

  const handleVisaProfileDeleted = (profileId) => {
    setVisaProfileItems((prev) => prev.filter((item) => item.profileId !== profileId))
    setSelectedVisaProfile((prev) => (prev?.profileId === profileId ? null : prev))
  }

  const currentItems = useMemo(() => grouped[activeTab] || [], [grouped, activeTab])
  const visibleVisaProfileItems = useMemo(
    () => visaProfileItems.filter(isVisaClientProfile),
    [visaProfileItems],
  )
  const visibleSurveyItems = useMemo(
    () => surveyItems.slice((surveyPage - 1) * SURVEY_PAGE_SIZE, surveyPage * SURVEY_PAGE_SIZE),
    [surveyItems, surveyPage],
  )
  const totalSurveyPages = Math.max(1, Math.ceil(surveyItems.length / SURVEY_PAGE_SIZE))
  const hasLocalNextPage = surveyPage < totalSurveyPages

  const goSurveyPage = async (targetPage) => {
    if (targetPage < 1) return
    if (targetPage <= totalSurveyPages) {
      setSurveyPage(targetPage)
      return
    }
    if (targetPage === totalSurveyPages + 1 && surveyLastKey && !surveyLoading) {
      await loadSurvey(surveyLastKey, true)
      setSurveyPage(targetPage)
    }
  }

  const handleAdminLogout = () => {
    userPool.getCurrentUser()?.signOut()
    navigate('/admin/login', { replace: true })
  }

  if (adminAuth.loading) {
    return (
      <main className="main-content admin-page admin-portal-page">
        <section className="admin-portal-shell admin-portal-auth-shell">
          <header className="visa-portal-dashboard-head admin-portal-head">
            <div>
              <p className="visa-portal-eyebrow">DD Immigration Admin</p>
              <h1>客户签证管理</h1>
              <p>查看客户信息表、签证材料与提交进度。</p>
            </div>
          </header>
          <p className="admin-loading">正在验证管理员身份...</p>
        </section>
      </main>
    )
  }

  if (!adminAuth.signedIn) {
    return <Navigate to="/admin/login" replace />
  }

  return (
    <main className="main-content admin-page admin-portal-page">
      <section className="admin-portal-shell">
      <header className="visa-portal-dashboard-head admin-portal-head">
        <div>
          <p className="visa-portal-eyebrow">DD Immigration Admin</p>
          <h1>客户签证管理</h1>
          <p>管理员：{adminAuth.username}</p>
        </div>
        <button type="button" className="admin-back-btn" onClick={handleAdminLogout}>退出登录</button>
      </header>
      <nav className="admin-tabs" aria-label="后台模块">
        <button
          type="button"
          className={`admin-tab-btn${activeView === 'visaProfiles' ? ' active' : ''}`}
          onClick={() => setActiveView('visaProfiles')}
        >
          客户签证材料
        </button>
        <button
          type="button"
          className={`admin-tab-btn${activeView === 'referrals' ? ' active' : ''}`}
          onClick={() => {
            setActiveView('referrals')
            setSelectedVisaProfile(null)
          }}
        >
          推广推荐
        </button>
        <button
          type="button"
          className={`admin-tab-btn${activeView === 'answers' ? ' active' : ''}`}
          onClick={() => {
            setActiveView('answers')
            setSelectedVisaProfile(null)
          }}
        >
          后台回答管理
        </button>
        <button
          type="button"
          className={`admin-tab-btn${activeView === 'survey' ? ' active' : ''}`}
          onClick={() => {
            setActiveView('survey')
            setSelectedVisaProfile(null)
          }}
        >
          Survey 数据
        </button>
      </nav>

      {activeView === 'answers' ? (
        <>
          <section className="admin-stats">
            <article className="admin-stat-card">
              <h2>工签</h2>
              <p>{counts.work_visa}</p>
            </article>
            <article className="admin-stat-card">
              <h2>学签</h2>
              <p>{counts.student_visa}</p>
            </article>
            <article className="admin-stat-card">
              <h2>旅游签</h2>
              <p>{counts.visitor_visa}</p>
            </article>
          </section>

          <nav className="admin-tabs" aria-label="回答分类">
            {TAB_OPTIONS.map((tab) => (
              <button
                key={tab.id}
                type="button"
                className={`admin-tab-btn${activeTab === tab.id ? ' active' : ''}`}
                onClick={() => setActiveTab(tab.id)}
              >
                {tab.label}
              </button>
            ))}
          </nav>

          {loading && <p className="admin-loading">加载中...</p>}
          {!loading && error && <p className="admin-error">加载失败：{error}</p>}

          {!loading && !error && (
            <section className="admin-list">
              {currentItems.length === 0 ? (
                <p className="admin-empty">当前分类暂无数据。</p>
              ) : (
                currentItems.map((item) => renderCard(activeTab, item))
              )}
            </section>
          )}
        </>
      ) : activeView === 'survey' ? (
        <>
          {surveyLoading && surveyItems.length === 0 && <p className="admin-loading">加载中...</p>}
          {!surveyLoading && surveyError && <p className="admin-error">加载失败：{surveyError}</p>}
          {!surveyLoading && !surveyError && (
            <section className="admin-list">
              {visibleSurveyItems.length === 0 ? (
                <p className="admin-empty">当前暂无 Survey 数据。</p>
              ) : (
                visibleSurveyItems.map((item, idx) => (
                  <SurveyCard key={`${item.createdAt || 'survey'}-${idx}`} item={item} />
                ))
              )}
            </section>
          )}
          <div className="admin-survey-actions">
            <nav className="cases-pagination" aria-label="Survey 分页">
              <button
                type="button"
                className="cases-pagination-nav"
                disabled={surveyLoading || surveyPage <= 1}
                onClick={() => void goSurveyPage(surveyPage - 1)}
              >
                上一页
              </button>

              {buildPageItems(surveyPage, totalSurveyPages).map((item) =>
                typeof item === 'number' ? (
                  <button
                    key={item}
                    type="button"
                    className={`cases-pagination-page${item === surveyPage ? ' active' : ''}`}
                    onClick={() => void goSurveyPage(item)}
                    aria-current={item === surveyPage ? 'page' : undefined}
                    disabled={surveyLoading}
                  >
                    {item}
                  </button>
                ) : (
                  <span key={item} className="cases-pagination-ellipsis" aria-hidden="true">
                    ...
                  </span>
                ),
              )}

              <button
                type="button"
                className="cases-pagination-nav"
                disabled={surveyLoading || (!hasLocalNextPage && !surveyLastKey)}
                onClick={() => void goSurveyPage(surveyPage + 1)}
              >
                下一页
              </button>
            </nav>
          </div>
        </>
      ) : activeView === 'referrals' ? (
        <>
          {!canManageVisaProfiles ? (
            <p className="admin-error">推广推荐需要 Cognito 管理员权限。</p>
          ) : (
            <>
              <div className="admin-survey-actions">
                <button
                  type="button"
                  className="admin-auth-btn"
                  onClick={() => {
                    setReferralsLoaded(false)
                    void loadReferrals()
                  }}
                  disabled={referralsLoading || !SHOW_REFERRALS_URL}
                >
                  {referralsLoading ? '刷新中...' : '刷新推广推荐'}
                </button>
              </div>
              {!SHOW_REFERRALS_URL && (
                <p className="admin-empty">推广推荐前端已搭好。接入 showReferrals API 后，这里会显示 DDReferrals 里的推荐关系。</p>
              )}
              {referralsLoading && referralItems.length === 0 && <p className="admin-loading">加载中...</p>}
              {!referralsLoading && referralsError && <p className="admin-error">加载失败：{referralsError}</p>}
              {!referralsLoading && !referralsError && SHOW_REFERRALS_URL && (
                <section className="admin-list">
                  {groupedReferralItems.length === 0 ? (
                    <p className="admin-empty">当前暂无推广推荐记录。</p>
                  ) : (
                    groupedReferralItems.map((group) => (
                      <ReferralGroupCard key={group.id} group={group} />
                    ))
                  )}
                </section>
              )}
            </>
          )}
        </>
      ) : (
        <>
          {!canManageVisaProfiles ? (
            <p className="admin-error">客户签证材料需要 Cognito 管理员权限。后台回答管理和 Survey 数据可以继续使用原来的 API 查看。</p>
          ) : selectedVisaProfile ? (
            <VisaProfileDetail
              item={selectedVisaProfile}
              onBack={() => setSelectedVisaProfile(null)}
              onDeleted={handleVisaProfileDeleted}
              authToken={adminAuth.token}
            />
          ) : (
            <>
              <div className="admin-survey-actions">
                <button
                  type="button"
                  className="admin-auth-btn"
                  onClick={() => {
                    setVisaProfilesLoaded(false)
                    setSelectedVisaProfile(null)
                    void loadVisaProfiles()
                  }}
                  disabled={visaProfilesLoading}
                >
                  {visaProfilesLoading ? '刷新中...' : '刷新客户签证材料'}
                </button>
              </div>
              {visaProfilesLoading && visibleVisaProfileItems.length === 0 && <p className="admin-loading">加载中...</p>}
              {!visaProfilesLoading && visaProfilesError && <p className="admin-error">加载失败：{visaProfilesError}</p>}
              {!visaProfilesLoading && !visaProfilesError && (
                <section className="admin-list">
                  {visibleVisaProfileItems.length === 0 ? (
                    <p className="admin-empty">当前暂无客户签证材料。</p>
                  ) : (
                    visibleVisaProfileItems.map((item) => (
                      <VisaProfileCard
                        key={item.profileId || item.updatedAt}
                        item={item}
                        onOpen={setSelectedVisaProfile}
                        onDeleted={handleVisaProfileDeleted}
                        authToken={adminAuth.token}
                      />
                    ))
                  )}
                </section>
              )}
            </>
          )}
        </>
      )}
      </section>
    </main>
  )
}

export default AdminPage
