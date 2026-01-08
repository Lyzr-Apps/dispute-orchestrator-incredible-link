import { useState, useRef, useEffect } from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Badge } from '@/components/ui/badge'
import { Separator } from '@/components/ui/separator'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Progress } from '@/components/ui/progress'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Label } from '@/components/ui/label'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import {
  MessageSquare,
  Send,
  ArrowLeft,
  ArrowRight,
  CheckCircle,
  XCircle,
  AlertCircle,
  Clock,
  FileText,
  ChevronDown,
  ChevronUp,
  Download,
  User,
  DollarSign,
  Calendar,
  Shield,
  AlertTriangle,
  Loader2,
  Menu,
  Building2,
  BarChart,
  History
} from 'lucide-react'
import { callAIAgent } from '@/utils/aiAgent'
import type { NormalizedAgentResponse } from '@/utils/aiAgent'
import { cn } from '@/lib/utils'

// AGENT IDS - FROM ORCHESTRATOR
const CUSTOMER_INTAKE_AGENT_ID = "695ffacd5dbd567753c07b12"
const DISPUTE_ANALYSIS_ORCHESTRATOR_ID = "695ffab15dbd567753c07b11"
const DECISION_COMMUNICATION_AGENT_ID = "695ffae95e0239738a836708"

// TypeScript Interfaces from actual_test_response in schemas
interface TimelineEvent {
  date: string
  event: string
}

interface TransactionDetails {
  transaction_date: string
  transaction_amount: number
  merchant_name: string
  transaction_description: string
}

interface CustomerIntakeResult {
  case_id: string
  customer_name: string
  contact_info: string
  dispute_summary: string
  transaction_details: TransactionDetails
  dispute_reason: string
  timeline: TimelineEvent[]
  desired_resolution: string
  supporting_evidence: string[]
  customer_sentiment: string
  urgency_level: string
  additional_notes: string
}

interface DecisionCommunicationResult {
  decision_outcome: string
  customer_message: string
  key_points: string[]
  reasoning_summary: string
  next_steps: string[]
  timeline: string
  required_actions: string[]
  contact_information: string
  tone: string
  additional_resources: string[]
}

interface ChatMessage {
  role: 'user' | 'agent'
  content: string
  timestamp: Date
}

interface DisputeCase {
  case_id: string
  customer_name: string
  transaction_amount: number
  merchant_name: string
  status: 'pending' | 'under_review' | 'approved' | 'denied'
  created_at: Date
}

// Screen types
type Screen = 'portal' | 'conversation' | 'review' | 'decision' | 'resolution'

export default function Home() {
  // Navigation state
  const [currentScreen, setCurrentScreen] = useState<Screen>('portal')
  const [sidebarOpen, setSidebarOpen] = useState(true)

  // Chat state
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [inputMessage, setInputMessage] = useState('')
  const [chatLoading, setChatLoading] = useState(false)
  const [chatError, setChatError] = useState<string | null>(null)

  // Case data state
  const [intakeResponse, setIntakeResponse] = useState<NormalizedAgentResponse | null>(null)
  const [caseSummary, setCaseSummary] = useState<CustomerIntakeResult | null>(null)
  const [summaryExpanded, setSummaryExpanded] = useState(false)

  // Edit mode for case review
  const [editMode, setEditMode] = useState(false)
  const [editedSummary, setEditedSummary] = useState<CustomerIntakeResult | null>(null)

  // Analysis state
  const [analysisLoading, setAnalysisLoading] = useState(false)
  const [analysisResponse, setAnalysisResponse] = useState<NormalizedAgentResponse | null>(null)

  // Decision state
  const [decisionLoading, setDecisionLoading] = useState(false)
  const [decisionResponse, setDecisionResponse] = useState<NormalizedAgentResponse | null>(null)
  const [finalDecision, setFinalDecision] = useState<DecisionCommunicationResult | null>(null)

  // Recent disputes (mock data)
  const [recentDisputes] = useState<DisputeCase[]>([
    {
      case_id: 'CASE-10001',
      customer_name: 'John Smith',
      transaction_amount: 450.00,
      merchant_name: 'TechStore Online',
      status: 'under_review',
      created_at: new Date('2026-01-06')
    },
    {
      case_id: 'CASE-10002',
      customer_name: 'Sarah Johnson',
      transaction_amount: 125.50,
      merchant_name: 'ABC Electronics',
      status: 'approved',
      created_at: new Date('2026-01-05')
    },
    {
      case_id: 'CASE-10003',
      customer_name: 'Mike Davis',
      transaction_amount: 89.99,
      merchant_name: 'Online Marketplace',
      status: 'denied',
      created_at: new Date('2026-01-04')
    }
  ])

  const scrollRef = useRef<HTMLDivElement>(null)

  // Auto-scroll chat to bottom
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight
    }
  }, [messages])

  // Handle starting new dispute
  const handleStartDispute = () => {
    setMessages([
      {
        role: 'agent',
        content: "Hello! I'm here to help you with your credit card dispute. To get started, please tell me about the transaction you'd like to dispute. Include details like the date, amount, merchant name, and why you're disputing it.",
        timestamp: new Date()
      }
    ])
    setCurrentScreen('conversation')
    setChatError(null)
  }

  // Handle sending chat message
  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!inputMessage.trim() || chatLoading) return

    const userMessage: ChatMessage = {
      role: 'user',
      content: inputMessage,
      timestamp: new Date()
    }

    setMessages(prev => [...prev, userMessage])
    setInputMessage('')
    setChatLoading(true)
    setChatError(null)

    try {
      const result = await callAIAgent(inputMessage, CUSTOMER_INTAKE_AGENT_ID)

      if (result.success && result.response) {
        const agentMessage: ChatMessage = {
          role: 'agent',
          content: typeof result.response === 'string' ? result.response : JSON.stringify(result.response, null, 2),
          timestamp: new Date()
        }
        setMessages(prev => [...prev, agentMessage])

        // Store the response for case summary
        setIntakeResponse(result.response as NormalizedAgentResponse)

        // If response contains structured case data, extract it
        if (result.response.status === 'success' && result.response.result) {
          const caseData = result.response.result as CustomerIntakeResult
          if (caseData.case_id) {
            setCaseSummary(caseData)
          }
        }
      } else {
        setChatError(result.error || 'Failed to get response from agent')
      }
    } catch (error) {
      setChatError('Network error occurred')
      console.error('Chat error:', error)
    } finally {
      setChatLoading(false)
    }
  }

  // Handle review summary
  const handleReviewSummary = () => {
    if (caseSummary) {
      setEditedSummary({ ...caseSummary })
      setCurrentScreen('review')
    }
  }

  // Handle analyze case
  const handleAnalyzeCase = async () => {
    setAnalysisLoading(true)
    const summaryToAnalyze = editedSummary || caseSummary

    try {
      const analysisMessage = `Analyze this dispute case: ${JSON.stringify(summaryToAnalyze)}`
      const result = await callAIAgent(analysisMessage, DISPUTE_ANALYSIS_ORCHESTRATOR_ID)

      if (result.success && result.response) {
        setAnalysisResponse(result.response as NormalizedAgentResponse)
        setCurrentScreen('decision')
      } else {
        alert(result.error || 'Analysis failed')
      }
    } catch (error) {
      alert('Network error during analysis')
      console.error('Analysis error:', error)
    } finally {
      setAnalysisLoading(false)
    }
  }

  // Handle deliver decision
  const handleDeliverDecision = async () => {
    setDecisionLoading(true)

    try {
      const decisionMessage = `Generate customer communication for this dispute decision: ${JSON.stringify(analysisResponse)}`
      const result = await callAIAgent(decisionMessage, DECISION_COMMUNICATION_AGENT_ID)

      if (result.success && result.response) {
        setDecisionResponse(result.response as NormalizedAgentResponse)

        if (result.response.status === 'success' && result.response.result) {
          setFinalDecision(result.response.result as DecisionCommunicationResult)
          setCurrentScreen('resolution')
        }
      } else {
        alert(result.error || 'Failed to generate decision communication')
      }
    } catch (error) {
      alert('Network error during decision communication')
      console.error('Decision error:', error)
    } finally {
      setDecisionLoading(false)
    }
  }

  // Handle download summary
  const handleDownloadSummary = () => {
    const summaryData = {
      case: caseSummary,
      analysis: analysisResponse,
      decision: finalDecision
    }
    const blob = new Blob([JSON.stringify(summaryData, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `dispute-${caseSummary?.case_id || 'summary'}.json`
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    URL.revokeObjectURL(url)
  }

  // Handle new dispute
  const handleNewDispute = () => {
    setMessages([])
    setInputMessage('')
    setCaseSummary(null)
    setIntakeResponse(null)
    setAnalysisResponse(null)
    setDecisionResponse(null)
    setFinalDecision(null)
    setEditedSummary(null)
    setCurrentScreen('portal')
  }

  // Render functions for inline components
  function Sidebar() {
    return (
      <div className={cn(
        "fixed left-0 top-0 h-full bg-[#1a365d] text-white transition-all duration-300 z-10",
        sidebarOpen ? "w-64" : "w-0 overflow-hidden"
      )}>
        <div className="p-6">
          <div className="flex items-center gap-2 mb-8">
            <Building2 className="h-8 w-8 text-[#38a169]" />
            <h1 className="text-xl font-bold">SecureBank</h1>
          </div>

          <nav className="space-y-2">
            <button
              onClick={() => setCurrentScreen('portal')}
              className="w-full flex items-center gap-3 px-4 py-3 rounded-lg hover:bg-white/10 transition-colors text-left"
            >
              <FileText className="h-5 w-5" />
              <span>Active Disputes</span>
            </button>
            <button className="w-full flex items-center gap-3 px-4 py-3 rounded-lg hover:bg-white/10 transition-colors text-left">
              <History className="h-5 w-5" />
              <span>Dispute History</span>
            </button>
            <button className="w-full flex items-center gap-3 px-4 py-3 rounded-lg hover:bg-white/10 transition-colors text-left">
              <BarChart className="h-5 w-5" />
              <span>Analytics</span>
            </button>
          </nav>
        </div>
      </div>
    )
  }

  function Header() {
    return (
      <header className="bg-white border-b border-gray-200 sticky top-0 z-5">
        <div className="px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setSidebarOpen(!sidebarOpen)}
            >
              <Menu className="h-5 w-5" />
            </Button>
            <h2 className="text-xl font-semibold text-gray-900">
              Credit Card Dispute Management
            </h2>
          </div>
          <div className="flex items-center gap-3">
            <div className="text-right">
              <p className="text-sm font-medium text-gray-900">Admin User</p>
              <p className="text-xs text-gray-500">Dispute Analyst</p>
            </div>
            <div className="w-10 h-10 rounded-full bg-[#1a365d] flex items-center justify-center">
              <User className="h-5 w-5 text-white" />
            </div>
          </div>
        </div>
      </header>
    )
  }

  function DisputePortalScreen() {
    return (
      <div className="space-y-8">
        <Card className="bg-gradient-to-br from-[#1a365d] to-[#2d4a75] text-white border-0">
          <CardHeader>
            <CardTitle className="text-2xl">Welcome to Dispute Resolution</CardTitle>
            <CardDescription className="text-gray-200">
              Our automated system helps you resolve credit card disputes quickly and efficiently
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="bg-white/10 rounded-lg p-4">
                <div className="flex items-center gap-2 mb-2">
                  <MessageSquare className="h-5 w-5 text-[#38a169]" />
                  <h3 className="font-semibold">Step 1: Intake</h3>
                </div>
                <p className="text-sm text-gray-200">
                  Share your dispute details through our conversational interface
                </p>
              </div>
              <div className="bg-white/10 rounded-lg p-4">
                <div className="flex items-center gap-2 mb-2">
                  <Shield className="h-5 w-5 text-[#38a169]" />
                  <h3 className="font-semibold">Step 2: Analysis</h3>
                </div>
                <p className="text-sm text-gray-200">
                  Our AI analyzes transaction data and policy compliance
                </p>
              </div>
              <div className="bg-white/10 rounded-lg p-4">
                <div className="flex items-center gap-2 mb-2">
                  <CheckCircle className="h-5 w-5 text-[#38a169]" />
                  <h3 className="font-semibold">Step 3: Resolution</h3>
                </div>
                <p className="text-sm text-gray-200">
                  Receive a clear decision with detailed explanation
                </p>
              </div>
            </div>
            <Button
              size="lg"
              className="w-full bg-[#38a169] hover:bg-[#2f855a] text-white"
              onClick={handleStartDispute}
            >
              <MessageSquare className="h-5 w-5 mr-2" />
              Start New Dispute
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Recent Disputes</CardTitle>
            <CardDescription>Overview of recent dispute cases</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {recentDisputes.map((dispute) => (
                <div
                  key={dispute.case_id}
                  className="flex items-center justify-between p-4 border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors"
                >
                  <div className="flex-1">
                    <div className="flex items-center gap-3 mb-1">
                      <span className="font-semibold text-gray-900">{dispute.case_id}</span>
                      <Badge
                        variant={
                          dispute.status === 'approved'
                            ? 'default'
                            : dispute.status === 'denied'
                            ? 'destructive'
                            : 'secondary'
                        }
                        className={cn(
                          dispute.status === 'approved' && 'bg-[#38a169] hover:bg-[#2f855a]',
                          dispute.status === 'under_review' && 'bg-[#d69e2e] hover:bg-[#b7791f] text-white'
                        )}
                      >
                        {dispute.status.replace('_', ' ')}
                      </Badge>
                    </div>
                    <p className="text-sm text-gray-600">{dispute.customer_name}</p>
                    <p className="text-sm text-gray-500">
                      ${dispute.transaction_amount.toFixed(2)} at {dispute.merchant_name}
                    </p>
                  </div>
                  <div className="text-right text-sm text-gray-500">
                    {dispute.created_at.toLocaleDateString()}
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    )
  }

  function ConversationScreen() {
    return (
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2">
          <Card className="h-[calc(100vh-12rem)]">
            <CardHeader className="border-b border-gray-200">
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle>Customer Intake</CardTitle>
                  <CardDescription>Conversational dispute information gathering</CardDescription>
                </div>
                <Button variant="outline" size="sm" onClick={() => setCurrentScreen('portal')}>
                  <ArrowLeft className="h-4 w-4 mr-2" />
                  Back
                </Button>
              </div>
            </CardHeader>
            <CardContent className="flex flex-col h-[calc(100%-5rem)]">
              <ScrollArea className="flex-1 pr-4" ref={scrollRef}>
                <div className="space-y-4 py-4">
                  {messages.map((msg, idx) => (
                    <div
                      key={idx}
                      className={cn(
                        "flex gap-3",
                        msg.role === 'user' ? "justify-end" : "justify-start"
                      )}
                    >
                      {msg.role === 'agent' && (
                        <div className="w-8 h-8 rounded-full bg-[#1a365d] flex items-center justify-center flex-shrink-0">
                          <Shield className="h-4 w-4 text-white" />
                        </div>
                      )}
                      <div
                        className={cn(
                          "max-w-[80%] rounded-lg p-4",
                          msg.role === 'user'
                            ? "bg-[#1a365d] text-white"
                            : "bg-gray-100 text-gray-900"
                        )}
                      >
                        <p className="text-sm whitespace-pre-wrap">{msg.content}</p>
                        <p className="text-xs mt-2 opacity-70">
                          {msg.timestamp.toLocaleTimeString()}
                        </p>
                      </div>
                      {msg.role === 'user' && (
                        <div className="w-8 h-8 rounded-full bg-[#38a169] flex items-center justify-center flex-shrink-0">
                          <User className="h-4 w-4 text-white" />
                        </div>
                      )}
                    </div>
                  ))}
                  {chatLoading && (
                    <div className="flex gap-3 justify-start">
                      <div className="w-8 h-8 rounded-full bg-[#1a365d] flex items-center justify-center">
                        <Shield className="h-4 w-4 text-white" />
                      </div>
                      <div className="bg-gray-100 rounded-lg p-4">
                        <Loader2 className="h-5 w-5 animate-spin text-gray-600" />
                      </div>
                    </div>
                  )}
                </div>
              </ScrollArea>

              {chatError && (
                <Alert variant="destructive" className="mt-4">
                  <AlertCircle className="h-4 w-4" />
                  <AlertDescription>{chatError}</AlertDescription>
                </Alert>
              )}

              <form onSubmit={handleSendMessage} className="flex gap-2 mt-4">
                <Input
                  value={inputMessage}
                  onChange={(e) => setInputMessage(e.target.value)}
                  placeholder="Type your message..."
                  disabled={chatLoading}
                  className="flex-1"
                />
                <Button type="submit" disabled={chatLoading || !inputMessage.trim()}>
                  {chatLoading ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Send className="h-4 w-4" />
                  )}
                </Button>
              </form>
            </CardContent>
          </Card>
        </div>

        <div className="lg:col-span-1">
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle className="text-lg">Case Summary</CardTitle>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => setSummaryExpanded(!summaryExpanded)}
                >
                  {summaryExpanded ? (
                    <ChevronUp className="h-4 w-4" />
                  ) : (
                    <ChevronDown className="h-4 w-4" />
                  )}
                </Button>
              </div>
            </CardHeader>
            {summaryExpanded && (
              <CardContent className="space-y-4">
                {caseSummary ? (
                  <>
                    <div>
                      <Label className="text-xs text-gray-500">Case ID</Label>
                      <p className="font-semibold">{caseSummary.case_id}</p>
                    </div>
                    <Separator />
                    <div>
                      <Label className="text-xs text-gray-500">Customer</Label>
                      <p className="font-semibold">{caseSummary.customer_name}</p>
                      <p className="text-sm text-gray-600">{caseSummary.contact_info}</p>
                    </div>
                    <Separator />
                    <div>
                      <Label className="text-xs text-gray-500">Transaction</Label>
                      <p className="font-semibold">
                        ${caseSummary.transaction_details.transaction_amount.toFixed(2)}
                      </p>
                      <p className="text-sm text-gray-600">
                        {caseSummary.transaction_details.merchant_name}
                      </p>
                      <p className="text-xs text-gray-500">
                        {caseSummary.transaction_details.transaction_date}
                      </p>
                    </div>
                    <Separator />
                    <div>
                      <Label className="text-xs text-gray-500">Urgency</Label>
                      <Badge
                        className={cn(
                          caseSummary.urgency_level === 'high'
                            ? 'bg-red-500 hover:bg-red-600'
                            : 'bg-[#d69e2e] hover:bg-[#b7791f]'
                        )}
                      >
                        {caseSummary.urgency_level}
                      </Badge>
                    </div>
                    <Button
                      className="w-full bg-[#38a169] hover:bg-[#2f855a]"
                      onClick={handleReviewSummary}
                    >
                      Review Summary
                      <ArrowRight className="h-4 w-4 ml-2" />
                    </Button>
                  </>
                ) : (
                  <div className="text-center py-8 text-gray-500">
                    <FileText className="h-12 w-12 mx-auto mb-2 opacity-50" />
                    <p className="text-sm">Case details will appear here as you chat</p>
                  </div>
                )}
              </CardContent>
            )}
          </Card>

          <Card className="mt-4">
            <CardHeader>
              <CardTitle className="text-lg">Progress</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                <div className="flex items-center justify-between text-sm">
                  <span>Information Gathering</span>
                  <CheckCircle className="h-4 w-4 text-[#38a169]" />
                </div>
                <Progress value={caseSummary ? 100 : 50} className="h-2" />
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    )
  }

  function CaseReviewScreen() {
    if (!caseSummary || !editedSummary) return null

    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-2xl font-bold text-gray-900">Case Review</h2>
            <p className="text-gray-600">Review and edit dispute details before analysis</p>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => setCurrentScreen('conversation')}>
              <ArrowLeft className="h-4 w-4 mr-2" />
              Back to Chat
            </Button>
            <Button
              variant="outline"
              onClick={() => setEditMode(!editMode)}
            >
              {editMode ? 'View Mode' : 'Edit Mode'}
            </Button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>Case Details</CardTitle>
                <CardDescription>Case ID: {editedSummary.case_id}</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label>Customer Name</Label>
                    {editMode ? (
                      <Input
                        value={editedSummary.customer_name}
                        onChange={(e) =>
                          setEditedSummary({ ...editedSummary, customer_name: e.target.value })
                        }
                      />
                    ) : (
                      <p className="font-semibold mt-1">{editedSummary.customer_name}</p>
                    )}
                  </div>
                  <div>
                    <Label>Contact Information</Label>
                    {editMode ? (
                      <Input
                        value={editedSummary.contact_info}
                        onChange={(e) =>
                          setEditedSummary({ ...editedSummary, contact_info: e.target.value })
                        }
                      />
                    ) : (
                      <p className="font-semibold mt-1">{editedSummary.contact_info}</p>
                    )}
                  </div>
                </div>

                <Separator />

                <div>
                  <Label>Dispute Summary</Label>
                  {editMode ? (
                    <Textarea
                      value={editedSummary.dispute_summary}
                      onChange={(e) =>
                        setEditedSummary({ ...editedSummary, dispute_summary: e.target.value })
                      }
                      rows={4}
                      className="mt-1"
                    />
                  ) : (
                    <p className="mt-1 text-gray-700">{editedSummary.dispute_summary}</p>
                  )}
                </div>

                <Separator />

                <div>
                  <Label className="text-lg font-semibold">Transaction Details</Label>
                  <div className="grid grid-cols-2 gap-4 mt-3">
                    <div>
                      <Label className="text-xs text-gray-500">Amount</Label>
                      {editMode ? (
                        <Input
                          type="number"
                          step="0.01"
                          value={editedSummary.transaction_details.transaction_amount}
                          onChange={(e) =>
                            setEditedSummary({
                              ...editedSummary,
                              transaction_details: {
                                ...editedSummary.transaction_details,
                                transaction_amount: parseFloat(e.target.value)
                              }
                            })
                          }
                        />
                      ) : (
                        <p className="font-semibold text-lg text-[#1a365d]">
                          ${editedSummary.transaction_details.transaction_amount.toFixed(2)}
                        </p>
                      )}
                    </div>
                    <div>
                      <Label className="text-xs text-gray-500">Date</Label>
                      {editMode ? (
                        <Input
                          type="date"
                          value={editedSummary.transaction_details.transaction_date}
                          onChange={(e) =>
                            setEditedSummary({
                              ...editedSummary,
                              transaction_details: {
                                ...editedSummary.transaction_details,
                                transaction_date: e.target.value
                              }
                            })
                          }
                        />
                      ) : (
                        <p className="font-semibold">
                          {editedSummary.transaction_details.transaction_date}
                        </p>
                      )}
                    </div>
                    <div>
                      <Label className="text-xs text-gray-500">Merchant</Label>
                      {editMode ? (
                        <Input
                          value={editedSummary.transaction_details.merchant_name}
                          onChange={(e) =>
                            setEditedSummary({
                              ...editedSummary,
                              transaction_details: {
                                ...editedSummary.transaction_details,
                                merchant_name: e.target.value
                              }
                            })
                          }
                        />
                      ) : (
                        <p className="font-semibold">
                          {editedSummary.transaction_details.merchant_name}
                        </p>
                      )}
                    </div>
                    <div>
                      <Label className="text-xs text-gray-500">Description</Label>
                      {editMode ? (
                        <Input
                          value={editedSummary.transaction_details.transaction_description}
                          onChange={(e) =>
                            setEditedSummary({
                              ...editedSummary,
                              transaction_details: {
                                ...editedSummary.transaction_details,
                                transaction_description: e.target.value
                              }
                            })
                          }
                        />
                      ) : (
                        <p className="font-semibold">
                          {editedSummary.transaction_details.transaction_description}
                        </p>
                      )}
                    </div>
                  </div>
                </div>

                <Separator />

                <div>
                  <Label>Dispute Reason</Label>
                  {editMode ? (
                    <Textarea
                      value={editedSummary.dispute_reason}
                      onChange={(e) =>
                        setEditedSummary({ ...editedSummary, dispute_reason: e.target.value })
                      }
                      rows={2}
                      className="mt-1"
                    />
                  ) : (
                    <p className="mt-1 text-gray-700">{editedSummary.dispute_reason}</p>
                  )}
                </div>

                <div>
                  <Label>Desired Resolution</Label>
                  {editMode ? (
                    <Textarea
                      value={editedSummary.desired_resolution}
                      onChange={(e) =>
                        setEditedSummary({ ...editedSummary, desired_resolution: e.target.value })
                      }
                      rows={2}
                      className="mt-1"
                    />
                  ) : (
                    <p className="mt-1 text-gray-700">{editedSummary.desired_resolution}</p>
                  )}
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Timeline</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {editedSummary.timeline.map((event, idx) => (
                    <div key={idx} className="flex gap-3">
                      <div className="flex flex-col items-center">
                        <div className="w-3 h-3 rounded-full bg-[#1a365d]"></div>
                        {idx < editedSummary.timeline.length - 1 && (
                          <div className="w-0.5 h-full bg-gray-300 mt-1"></div>
                        )}
                      </div>
                      <div className="flex-1 pb-4">
                        <p className="text-sm font-semibold text-gray-900">{event.event}</p>
                        <p className="text-xs text-gray-500">{event.date}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </div>

          <div className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>Supporting Evidence</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-2">
                  {editedSummary.supporting_evidence.map((evidence, idx) => (
                    <div
                      key={idx}
                      className="flex items-start gap-2 p-3 bg-gray-50 rounded-lg"
                    >
                      <FileText className="h-4 w-4 text-gray-600 flex-shrink-0 mt-0.5" />
                      <p className="text-sm text-gray-700">{evidence}</p>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Case Metadata</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div>
                  <Label className="text-xs text-gray-500">Customer Sentiment</Label>
                  <Badge className="mt-1 bg-[#d69e2e] hover:bg-[#b7791f]">
                    {editedSummary.customer_sentiment}
                  </Badge>
                </div>
                <div>
                  <Label className="text-xs text-gray-500">Urgency Level</Label>
                  <Badge
                    className={cn(
                      "mt-1",
                      editedSummary.urgency_level === 'high'
                        ? 'bg-red-500 hover:bg-red-600'
                        : 'bg-[#d69e2e] hover:bg-[#b7791f]'
                    )}
                  >
                    {editedSummary.urgency_level}
                  </Badge>
                </div>
                <div>
                  <Label className="text-xs text-gray-500">Additional Notes</Label>
                  <p className="text-sm text-gray-700 mt-1">{editedSummary.additional_notes}</p>
                </div>
              </CardContent>
            </Card>

            <Card className="border-[#38a169] bg-[#38a169]/5">
              <CardHeader>
                <CardTitle className="text-lg">Ready to Analyze?</CardTitle>
                <CardDescription>
                  Proceed with automated dispute analysis
                </CardDescription>
              </CardHeader>
              <CardContent>
                <Button
                  className="w-full bg-[#38a169] hover:bg-[#2f855a]"
                  onClick={handleAnalyzeCase}
                  disabled={analysisLoading}
                >
                  {analysisLoading ? (
                    <>
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                      Analyzing...
                    </>
                  ) : (
                    <>
                      Analyze Case
                      <ArrowRight className="h-4 w-4 ml-2" />
                    </>
                  )}
                </Button>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    )
  }

  function DecisionReviewScreen() {
    if (!analysisResponse) return null

    // Mock data for display since orchestrator may not return structured data
    const mockTransactionEvidence = {
      transaction_id: 'TXN-20240614-0001',
      card_last_four: '1234',
      transaction_amount: caseSummary?.transaction_details.transaction_amount || 150.0,
      merchant_name: caseSummary?.transaction_details.merchant_name || 'ABC Electronics',
      transaction_date: caseSummary?.transaction_details.transaction_date || '2024-06-14',
      location: 'Online Transaction',
      ip_address: '192.168.1.1',
      device_info: 'Mobile Device - iOS',
      recent_transactions: 3
    }

    const mockComplianceAssessment = {
      policy_matched: 'Regulation E - Unauthorized Transactions',
      eligibility_status: 'Eligible for Review',
      approval_threshold: '$500 or less - Standard Processing',
      required_documentation: 'Customer statement, Transaction logs',
      sop_reference: 'SOP-FRAUD-001: Unauthorized Transaction Procedures'
    }

    const mockDecision = {
      preliminary_decision: 'Approve',
      confidence_score: 85,
      reasoning:
        'Transaction shows indicators of unauthorized activity. Customer reported promptly, no prior disputes, transaction outside normal pattern.'
    }

    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-2xl font-bold text-gray-900">Decision Review</h2>
            <p className="text-gray-600">Review evidence and preliminary decision</p>
          </div>
          <Button variant="outline" onClick={() => setCurrentScreen('review')}>
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back to Review
          </Button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <Card>
            <CardHeader className="bg-blue-50">
              <CardTitle className="flex items-center gap-2">
                <FileText className="h-5 w-5 text-blue-600" />
                Transaction Evidence
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 pt-6">
              <div>
                <Label className="text-xs text-gray-500">Transaction ID</Label>
                <p className="font-mono text-sm">{mockTransactionEvidence.transaction_id}</p>
              </div>
              <div>
                <Label className="text-xs text-gray-500">Card</Label>
                <p className="font-semibold">**** {mockTransactionEvidence.card_last_four}</p>
              </div>
              <div>
                <Label className="text-xs text-gray-500">Amount</Label>
                <p className="font-semibold text-lg text-[#1a365d]">
                  ${mockTransactionEvidence.transaction_amount.toFixed(2)}
                </p>
              </div>
              <div>
                <Label className="text-xs text-gray-500">Merchant</Label>
                <p className="font-semibold">{mockTransactionEvidence.merchant_name}</p>
              </div>
              <div>
                <Label className="text-xs text-gray-500">Date & Time</Label>
                <p className="text-sm">{mockTransactionEvidence.transaction_date}</p>
              </div>
              <Separator />
              <div>
                <Label className="text-xs text-gray-500">Location</Label>
                <p className="text-sm">{mockTransactionEvidence.location}</p>
              </div>
              <div>
                <Label className="text-xs text-gray-500">IP Address</Label>
                <p className="font-mono text-sm">{mockTransactionEvidence.ip_address}</p>
              </div>
              <div>
                <Label className="text-xs text-gray-500">Device</Label>
                <p className="text-sm">{mockTransactionEvidence.device_info}</p>
              </div>
              <div>
                <Label className="text-xs text-gray-500">Recent Transactions (30 days)</Label>
                <p className="text-sm font-semibold">{mockTransactionEvidence.recent_transactions}</p>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="bg-purple-50">
              <CardTitle className="flex items-center gap-2">
                <Shield className="h-5 w-5 text-purple-600" />
                Compliance Assessment
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 pt-6">
              <div>
                <Label className="text-xs text-gray-500">Applicable Policy</Label>
                <p className="text-sm font-semibold text-purple-700">
                  {mockComplianceAssessment.policy_matched}
                </p>
              </div>
              <div>
                <Label className="text-xs text-gray-500">Eligibility Status</Label>
                <Badge className="bg-[#38a169] hover:bg-[#2f855a]">
                  {mockComplianceAssessment.eligibility_status}
                </Badge>
              </div>
              <div>
                <Label className="text-xs text-gray-500">Approval Threshold</Label>
                <p className="text-sm">{mockComplianceAssessment.approval_threshold}</p>
              </div>
              <Separator />
              <div>
                <Label className="text-xs text-gray-500">Required Documentation</Label>
                <div className="mt-2 space-y-1">
                  {mockComplianceAssessment.required_documentation.split(', ').map((doc, idx) => (
                    <div key={idx} className="flex items-center gap-2 text-sm">
                      <CheckCircle className="h-3 w-3 text-[#38a169]" />
                      <span>{doc}</span>
                    </div>
                  ))}
                </div>
              </div>
              <Separator />
              <div>
                <Label className="text-xs text-gray-500">SOP Reference</Label>
                <p className="text-sm font-mono bg-gray-50 p-2 rounded border border-gray-200">
                  {mockComplianceAssessment.sop_reference}
                </p>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="bg-green-50">
              <CardTitle className="flex items-center gap-2">
                <CheckCircle className="h-5 w-5 text-green-600" />
                Preliminary Decision
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 pt-6">
              <div className="text-center py-4">
                <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-[#38a169] mb-3">
                  <CheckCircle className="h-8 w-8 text-white" />
                </div>
                <h3 className="text-2xl font-bold text-[#38a169]">
                  {mockDecision.preliminary_decision}
                </h3>
                <p className="text-sm text-gray-600 mt-1">Recommended Action</p>
              </div>

              <Separator />

              <div>
                <Label className="text-xs text-gray-500">Confidence Score</Label>
                <div className="mt-2">
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-2xl font-bold text-[#1a365d]">
                      {mockDecision.confidence_score}%
                    </span>
                    <Badge className="bg-[#38a169] hover:bg-[#2f855a]">High</Badge>
                  </div>
                  <Progress value={mockDecision.confidence_score} className="h-2" />
                </div>
              </div>

              <Separator />

              <div>
                <Label className="text-xs text-gray-500">Reasoning</Label>
                <p className="text-sm text-gray-700 mt-2 leading-relaxed">
                  {mockDecision.reasoning}
                </p>
              </div>

              <Separator />

              <div className="space-y-2">
                <Button
                  className="w-full bg-[#38a169] hover:bg-[#2f855a]"
                  onClick={handleDeliverDecision}
                  disabled={decisionLoading}
                >
                  {decisionLoading ? (
                    <>
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                      Generating...
                    </>
                  ) : (
                    <>
                      Deliver Decision
                      <ArrowRight className="h-4 w-4 ml-2" />
                    </>
                  )}
                </Button>
                <Button variant="outline" className="w-full">
                  <AlertTriangle className="h-4 w-4 mr-2" />
                  Request Manual Review
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Analysis Details</CardTitle>
          </CardHeader>
          <CardContent>
            <pre className="bg-gray-50 p-4 rounded-lg text-xs overflow-auto max-h-64">
              {JSON.stringify(analysisResponse, null, 2)}
            </pre>
          </CardContent>
        </Card>
      </div>
    )
  }

  function ResolutionScreen() {
    if (!finalDecision) return null

    const isApproved = finalDecision.decision_outcome.toLowerCase().includes('approv')

    return (
      <div className="space-y-6 max-w-4xl mx-auto">
        <Card
          className={cn(
            'border-2',
            isApproved ? 'border-[#38a169] bg-[#38a169]/5' : 'border-red-500 bg-red-50'
          )}
        >
          <CardHeader>
            <div className="flex items-center gap-4">
              <div
                className={cn(
                  'w-16 h-16 rounded-full flex items-center justify-center',
                  isApproved ? 'bg-[#38a169]' : 'bg-red-500'
                )}
              >
                {isApproved ? (
                  <CheckCircle className="h-8 w-8 text-white" />
                ) : (
                  <XCircle className="h-8 w-8 text-white" />
                )}
              </div>
              <div>
                <CardTitle className="text-2xl">
                  Dispute {isApproved ? 'Approved' : 'Denied'}
                </CardTitle>
                <CardDescription>
                  Case ID: {caseSummary?.case_id || 'N/A'}
                </CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <p className="text-gray-700 leading-relaxed">{finalDecision.customer_message}</p>
          </CardContent>
        </Card>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <FileText className="h-5 w-5 text-[#1a365d]" />
                Key Points
              </CardTitle>
            </CardHeader>
            <CardContent>
              <ul className="space-y-2">
                {finalDecision.key_points.map((point, idx) => (
                  <li key={idx} className="flex gap-2">
                    <CheckCircle className="h-5 w-5 text-[#38a169] flex-shrink-0 mt-0.5" />
                    <span className="text-sm text-gray-700">{point}</span>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Clock className="h-5 w-5 text-[#1a365d]" />
                Timeline
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-gray-700">{finalDecision.timeline}</p>
            </CardContent>
          </Card>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Reasoning Summary</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-gray-700 leading-relaxed">{finalDecision.reasoning_summary}</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Next Steps</CardTitle>
          </CardHeader>
          <CardContent>
            <ol className="space-y-3">
              {finalDecision.next_steps.map((step, idx) => (
                <li key={idx} className="flex gap-3">
                  <div className="w-6 h-6 rounded-full bg-[#1a365d] text-white flex items-center justify-center flex-shrink-0 text-sm font-semibold">
                    {idx + 1}
                  </div>
                  <p className="text-sm text-gray-700 pt-0.5">{step}</p>
                </li>
              ))}
            </ol>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Required Actions</CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="space-y-2">
              {finalDecision.required_actions.map((action, idx) => (
                <li key={idx} className="flex gap-2">
                  <AlertCircle className="h-5 w-5 text-[#d69e2e] flex-shrink-0 mt-0.5" />
                  <span className="text-sm text-gray-700">{action}</span>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Contact Information</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-gray-700">{finalDecision.contact_information}</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Additional Resources</CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="space-y-2">
              {finalDecision.additional_resources.map((resource, idx) => (
                <li key={idx} className="text-sm text-blue-600 hover:underline">
                  {resource}
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>

        <div className="flex gap-4">
          <Button
            variant="outline"
            className="flex-1"
            onClick={handleDownloadSummary}
          >
            <Download className="h-4 w-4 mr-2" />
            Download Summary
          </Button>
          <Button
            className="flex-1 bg-[#1a365d] hover:bg-[#2d4a75]"
            onClick={handleNewDispute}
          >
            <MessageSquare className="h-4 w-4 mr-2" />
            New Dispute
          </Button>
        </div>
      </div>
    )
  }

  // Main render
  return (
    <div className="min-h-screen bg-gray-50">
      <Sidebar />
      <div
        className={cn(
          'transition-all duration-300',
          sidebarOpen ? 'ml-64' : 'ml-0'
        )}
      >
        <Header />
        <main className="p-6">
          {currentScreen === 'portal' && <DisputePortalScreen />}
          {currentScreen === 'conversation' && <ConversationScreen />}
          {currentScreen === 'review' && <CaseReviewScreen />}
          {currentScreen === 'decision' && <DecisionReviewScreen />}
          {currentScreen === 'resolution' && <ResolutionScreen />}
        </main>
      </div>
    </div>
  )
}
