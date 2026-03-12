"use client"

import { useState, useEffect, useCallback, useRef } from "react"
import { useRouter } from "next/navigation"
import { IconCheck, IconFile, IconLoader2, IconCloudUpload, IconX, IconEye, IconDownload } from "@tabler/icons-react"
import { Upload } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Progress } from "@/components/ui/progress"
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog"
import { toast } from "sonner"
import { me } from "@/lib/auth"
import { profileApi, documentsApi, ApiRequestError } from "@/lib/api"
import { useLocalDraft } from "@/hooks/use-local-draft"

interface ProfileForm {
  nom: string
  prenom: string
  nom_ar: string
  prenom_ar: string
  cin: string
  email: string
  date_naissance: string
  etablissement: string
  ville: string
  departement: string
  grade_actuel: string
  date_recrutement_es: string
  is_fonctionnaire: string
  date_recrutement_fp: string
  numero_som: string
  telephone: string
  specialite: string
  date_soutenance_habilitation: string
  engagement_honneur: boolean
  demande_doc?: UploadedCv | null
  cv_doc?: UploadedCv | null
  doctorat_doc?: UploadedCv | null
  habilitation_doc?: UploadedCv | null
  arrete_doc?: UploadedCv | null
}

interface UploadedCv {
  id: number
  original_name: string
  size: number
}

interface LocalGeneratedPdf {
  blob: Blob
  url: string
  fileName: string
  hash: string
  generatedAt: string
}

const GRADE_OPTIONS = ["MCH-A", "MCH-B", "MCH-C", "MCH-D"]

const SPECIALITES = [
  "Mathématiques et Informatique",
  "Physique et chimie",
  "Biologie et Géologie",
  "Economie et Droit",
  "Sciences humaines"
]

const UNIVERSITES_PAR_VILLE: Record<string, string[]> = {
  "Marrakech": [
    "FSTG Marrakech – Faculté des Sciences et Techniques Guéliz",
    "FSSM Marrakech – Faculté des Sciences Semlalia",
    "FLSH Marrakech – Faculté des Lettres et Sciences Humaines",
    "FSJES Marrakech – Faculté des Sciences Juridiques, Économiques et Sociales",
    "ENSA Marrakech – École Nationale des Sciences Appliquées",
    "ENCG Marrakech – École Nationale de Commerce et de Gestion",
    "ENS Marrakech – École Normale Supérieure",
    "FPM Marrakech – Faculté Polydisciplinaire de Marrakech",
  ],
  "Safi": [
    "ENCG Safi – École Nationale de Commerce et de Gestion",
    "ENSA Safi – École Nationale des Sciences Appliquées",
    "EST Safi – École Supérieure de Technologie",
    "FPS Safi – Faculté Polydisciplinaire de Safi",
  ],
  "Essaouira": [
    "EST Essaouira – École Supérieure de Technologie",
    "FPE Essaouira – Faculté Polydisciplinaire d’Essaouira",
  ],
  "El Kelaa Sraghna": [
    "EST-K – École Supérieure de Technologie",
    "FSJES-K – Faculté des Sciences Juridiques, Économiques et Sociales"
  ]
}

const VILLES = Object.keys(UNIVERSITES_PAR_VILLE)

const MAX_FILE_SIZE = 10 * 1024 * 1024

function normalizeDateForInput(value: string | null | undefined): string {
  if (!value) return ""
  // Backend returns ISO timestamps; <input type="date"> expects YYYY-MM-DD.
  if (value.length >= 10) return value.slice(0, 10)
  return value
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} o`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} Ko`
  return `${(bytes / (1024 * 1024)).toFixed(1)} Mo`
}

interface UploadCardProps {
  title: string
  uploadedFile: UploadedCv | null | undefined
  uploading: boolean
  progress: number
  error?: string
  onUpload: (file: File) => void
  onDelete: () => void
  onPreview: () => void
  id: string
}

function UploadCard({ title, uploadedFile, uploading, progress, error, onUpload, onDelete, onPreview, id }: UploadCardProps) {
  const [dragOver, setDragOver] = useState(false)
  const isUploaded = !!uploadedFile && !uploading

  const cardClass = isUploaded
    ? "border-green-500/60 bg-green-50/40 shadow-sm shadow-green-100 dark:border-green-700 dark:bg-green-950/20"
    : "border-border/70"

  const dropAreaClass = isUploaded
    ? "border-green-500 bg-green-50/60 dark:bg-green-950/30"
    : dragOver
      ? "border-primary bg-primary/5"
      : "border-muted-foreground/25 hover:border-primary/50"

  return (
    <Card className={`h-full transition-colors ${cardClass}`}>
      <CardHeader>
        <CardTitle className="text-base">{title}</CardTitle>
      </CardHeader>
      <CardContent className="flex h-full flex-col gap-4">
        <input
          id={id}
          type="file"
          accept=".pdf"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0]
            if (file) onUpload(file)
            e.target.value = ""
          }}
        />

        <div
          onDrop={(e) => {
            e.preventDefault()
            setDragOver(false)
            const file = e.dataTransfer.files?.[0]
            if (file) onUpload(file)
          }}
          onDragOver={(e) => {
            e.preventDefault()
            setDragOver(true)
          }}
          onDragLeave={(e) => {
            e.preventDefault()
            setDragOver(false)
          }}
          onClick={() => {
            if (!uploading) {
              document.getElementById(id)?.click()
            }
          }}
          className={`rounded-xl border-2 border-dashed p-6 text-center transition ${
            dropAreaClass
          } ${uploading ? "pointer-events-none opacity-70" : "cursor-pointer"}`}
        >
          {uploading ? (
            <div className="mx-auto max-w-xs space-y-3">
              <IconLoader2 className="mx-auto size-8 animate-spin text-primary" />
              <Progress value={progress} className="h-2" />
              <p className="text-sm text-muted-foreground">Téléversement… {progress}%</p>
            </div>
          ) : (
            <div className="space-y-2">
              <IconCloudUpload className={`mx-auto size-8 ${isUploaded ? "text-green-600" : "text-primary"}`} />
              <p className="font-medium">
                {isUploaded ? "Fichier téléversé" : "Glissez-déposez le fichier PDF ici"}
              </p>
              <p className="text-sm text-muted-foreground">
                {isUploaded ? "Vous pouvez remplacer ce fichier à tout moment." : "PDF uniquement, 10 MB maximum."}
              </p>
            </div>
          )}
        </div>

        {error && <p className="text-xs font-medium text-red-600">{error}</p>}

        {uploadedFile && (
          <div className="mt-auto flex items-center gap-3 rounded-lg border bg-background/80 p-3">
            <IconFile className="size-5 text-primary" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium">{uploadedFile.original_name}</p>
              <p className="text-xs text-muted-foreground">{formatBytes(uploadedFile.size)}</p>
            </div>
            <Button type="button" variant="ghost" size="icon" onClick={onPreview}>
              <IconEye className="size-4 text-muted-foreground" />
            </Button>
            <Button type="button" variant="ghost" size="icon" onClick={onDelete}>
              <IconX className="size-4 text-red-500" />
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  )
}

export default function ProfilPage() {
  const router = useRouter()
  const [loading, setLoading] = useState(false)
  const [initialLoading, setInitialLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  
  // CV Profile
  const [uploadingCv, setUploadingCv] = useState(false)
  const [cvProgress, setCvProgress] = useState(0)

  // Doctorat
  const [uploadingDoctorat, setUploadingDoctorat] = useState(false)
  const [doctoratProgress, setDoctoratProgress] = useState(0)

  // Habilitation
  const [uploadingHabilitation, setUploadingHabilitation] = useState(false)
  const [habilitationProgress, setHabilitationProgress] = useState(0)

  // Arreté
  const [uploadingArrete, setUploadingArrete] = useState(false)
  const [arreteProgress, setArreteProgress] = useState(0)
  const [uploadingDemande, setUploadingDemande] = useState(false)
  const [demandeProgress, setDemandeProgress] = useState(0)

  const [previewDocument, setPreviewDocument] = useState<UploadedCv | null>(null)
  const [engagementGenerating, setEngagementGenerating] = useState(false)
  const [demandeGenerating, setDemandeGenerating] = useState(false)
  const [engagementDoc, setEngagementDoc] = useState<LocalGeneratedPdf | null>(null)
  const [demandeDoc, setDemandeDoc] = useState<LocalGeneratedPdf | null>(null)
  const signatureCanvasRef = useRef<HTMLCanvasElement | null>(null)
  const demandeSignatureCanvasRef = useRef<HTMLCanvasElement | null>(null)
  const hasSignatureDrawnRef = useRef(false)
  const hasDemandeSignatureDrawnRef = useRef(false)
  const [isDrawingSignature, setIsDrawingSignature] = useState(false)
  const [isDrawingDemandeSignature, setIsDrawingDemandeSignature] = useState(false)
  const [hasSignature, setHasSignature] = useState(false)
  const [hasDemandeSignature, setHasDemandeSignature] = useState(false)
  const [uploadErrors, setUploadErrors] = useState<{
    cv_doc?: string
    doctorat_doc?: string
    habilitation_doc?: string
    arrete_doc?: string
    demande_doc?: string
    engagement_honneur?: string
    demande_signature?: string
  }>({})
  const [errors, setErrors] = useState<Partial<Record<keyof ProfileForm, string>>>({})
  
  // Use localStorage for draft persistence
  const { 
    data: form, 
    setData: setForm, 
    clearDraft,
    lastSaved 
  } = useLocalDraft<ProfileForm>("profile", {
    nom: "",
    prenom: "",
    nom_ar: "",
    prenom_ar: "",
    cin: "",
    email: "",
    date_naissance: "",
    etablissement: "",
    ville: "",
    departement: "",
    grade_actuel: "",
    date_recrutement_es: "",
    is_fonctionnaire: "non",
    date_recrutement_fp: "",
    numero_som: "",
    telephone: "",
    specialite: "",
    date_soutenance_habilitation: "",
    engagement_honneur: false,
    demande_doc: null,
    cv_doc: null,
    doctorat_doc: null,
    habilitation_doc: null,
    arrete_doc: null,
  })

  // Load from API and pre-fill from Google OAuth
  useEffect(() => {
    const loadData = async () => {
      try {
        // First try to load from API
        const [{ profile, user }, docs] = await Promise.all([
          profileApi.getProfile(),
          documentsApi.getAll(),
        ])

        const docState: Partial<ProfileForm> = {}
        if (docs.documents.length > 0) {
          const cv = docs.documents.find(d => d.type === 'profile_pdf')
          if (cv) {
            docState.cv_doc = { id: cv.id, original_name: cv.original_name, size: cv.size }
          }

          const doc = docs.documents.find(d => d.type === 'diplome_doctorat')
          if (doc) {
            docState.doctorat_doc = { id: doc.id, original_name: doc.original_name, size: doc.size }
          }

          const hab = docs.documents.find(d => d.type === 'diplome_habilitation')
          if (hab) {
            docState.habilitation_doc = { id: hab.id, original_name: hab.original_name, size: hab.size }
          }

          const arr = docs.documents.find(d => d.type === 'arrete_titularisation')
          if (arr) {
            docState.arrete_doc = { id: arr.id, original_name: arr.original_name, size: arr.size }
          }

          const demande = docs.documents.find(d => d.type === "signed_document")
          if (demande) {
            docState.demande_doc = {
              id: demande.id,
              original_name: demande.original_name,
              size: demande.size,
            }
          }
        }
        
        if (profile) {
          // Profile exists in DB, use it (overrides localStorage draft)
          setForm((prev) => ({
            ...prev,
            ...docState,
            nom: profile.nom,
            prenom: profile.prenom,
            nom_ar: profile.nom_ar || "",
            prenom_ar: profile.prenom_ar || "",
            cin: profile.cin || "",
            email: profile.email || "",
            date_naissance: normalizeDateForInput(profile.date_naissance),
            etablissement: profile.etablissement,
            ville: profile.ville,
            departement: profile.departement,
            grade_actuel: profile.grade_actuel,
            date_recrutement_es: normalizeDateForInput(profile.date_recrutement_es),
            is_fonctionnaire: profile.date_recrutement_fp ? "oui" : "non",
            date_recrutement_fp: normalizeDateForInput(profile.date_recrutement_fp),
            numero_som: profile.numero_som || "",
            telephone: profile.telephone,
            specialite: profile.specialite,
            date_soutenance_habilitation: normalizeDateForInput(profile.date_soutenance_habilitation),
          }))
        } else if (user) {
          // No profile yet, pre-fill from user (Google OAuth)
          const [prenom, ...nomParts] = user.name.split(" ")
          setForm((prev) => ({
            ...prev,
            ...docState,
            email: user.email,
            prenom: prev.prenom || prenom || "",
            nom: prev.nom || nomParts.join(" ") || "",
          }))
        } else if (Object.keys(docState).length > 0) {
          // No profile yet but documents exist (rare case)
          setForm(prev => ({ ...prev, ...docState }))
        }
      } catch {
        // If API fails, try to get user info for email pre-fill
        try {
          const user = await me()
          if (user) {
            const [prenom, ...nomParts] = user.name.split(" ")
            setForm((prev) => ({
              ...prev,
              email: user.email,
              prenom: prev.prenom || prenom || "",
              nom: prev.nom || nomParts.join(" ") || "",
            }))
          }
        } catch {
          // Ignore
        }
      } finally {
        setInitialLoading(false)
      }
    }
    
    loadData()
  }, [setForm])

  // Auto-save to API (debounced)
  const autoSave = useCallback(async () => {
    if (!form.nom && !form.prenom) return
    
    setSaving(true)
    try {
      await profileApi.autosave({
        nom: form.nom,
        prenom: form.prenom,
        nom_ar: form.nom_ar || undefined,
        prenom_ar: form.prenom_ar || undefined,
        cin: form.cin || undefined,
        email: form.email || undefined,
        date_naissance: normalizeDateForInput(form.date_naissance) || undefined,
        etablissement: form.etablissement || undefined,
        ville: form.ville || undefined,
        departement: form.departement || undefined,
        grade_actuel: form.grade_actuel || undefined,
        date_recrutement_es: normalizeDateForInput(form.date_recrutement_es) || undefined,
        date_recrutement_fp: form.is_fonctionnaire === "oui" ? (normalizeDateForInput(form.date_recrutement_fp) || undefined) : null,
        numero_som: form.numero_som || undefined,
        telephone: form.telephone || undefined,
        specialite: form.specialite || undefined,
        date_soutenance_habilitation: normalizeDateForInput(form.date_soutenance_habilitation) || undefined,
      })
    } catch {
      // Auto-save failures are silent - localStorage backup is there
    } finally {
      setSaving(false)
    }
  }, [form])

  useEffect(() => {
    if (initialLoading) return
    
    const timer = setTimeout(() => {
      if (form.nom || form.prenom) {
        autoSave()
      }
    }, 3000) // Auto-save every 3 seconds of inactivity
    
    return () => clearTimeout(timer)
  }, [form, autoSave, initialLoading])

  // Calculate ancienneté
  const calculateAnciennete = () => {
    if (!form.date_recrutement_es) return null
    const recrutementDate = new Date(form.date_recrutement_es)
    const now = new Date()
    const years = Math.floor((now.getTime() - recrutementDate.getTime()) / (365.25 * 24 * 60 * 60 * 1000))
    const months = Math.floor(((now.getTime() - recrutementDate.getTime()) % (365.25 * 24 * 60 * 60 * 1000)) / (30 * 24 * 60 * 60 * 1000))
    return { years, months }
  }

  const anciennete = calculateAnciennete()

  useEffect(() => {
    return () => {
      if (engagementDoc?.url) {
        URL.revokeObjectURL(engagementDoc.url)
      }
      if (demandeDoc?.url) {
        URL.revokeObjectURL(demandeDoc.url)
      }
    }
  }, [engagementDoc, demandeDoc])

  const updateField = <K extends keyof ProfileForm>(key: K, value: ProfileForm[K]) => {
    setForm((prev) => {
      const next = { ...prev, [key]: value }
      // Reset etablissement when ville changes
      if (key === "ville" && value !== prev.ville) {
        next.etablissement = ""
      }
      return next
    })
    if (errors[key]) {
      setErrors((prev) => ({ ...prev, [key]: undefined }))
    }
  }

  const validateCvFile = (file: File): string | null => {
    const isPdfMime = file.type === "application/pdf"
    const isPdfExtension = file.name.toLowerCase().endsWith(".pdf")
    if (!isPdfMime && !isPdfExtension) {
      return "Seuls les fichiers PDF sont autorisés."
    }
    if (file.size > MAX_FILE_SIZE) {
      return "Le fichier dépasse la taille maximale autorisée (10 MB)."
    }
    return null
  }

  const uploadDocument = async (
    file: File, 
    type: "profile_pdf" | "diplome_doctorat" | "diplome_habilitation" | "arrete_titularisation" | "signed_document",
    field: keyof ProfileForm,
    setUploading: (loading: boolean) => void,
    setProgress: (percent: number) => void,
    currentDoc: UploadedCv | null | undefined
  ) => {
    const validationError = validateCvFile(file)
    if (validationError) {
      if (field === "cv_doc" || field === "doctorat_doc" || field === "habilitation_doc" || field === "arrete_doc" || field === "demande_doc") {
        setUploadErrors((prev) => ({ ...prev, [field]: validationError }))
      }
      toast.error(validationError)
      return
    }

    if (field === "cv_doc" || field === "doctorat_doc" || field === "habilitation_doc" || field === "arrete_doc" || field === "demande_doc") {
      setUploadErrors((prev) => ({ ...prev, [field]: undefined }))
    }
    setUploading(true)
    setProgress(0)

    try {
      const response = await documentsApi.upload(file, type, (percent) => {
        setProgress(percent)
      })

      // Delete old document after successful upload of the new one
      if (currentDoc) {
        try {
          await documentsApi.delete(currentDoc.id)
        } catch (e) {
          console.error("Failed to delete old document:", e)
        }
      }

      updateField(field, {
        id: response.document.id,
        original_name: response.document.original_name,
        size: response.document.size,
      })

      toast.success("Fichier téléversé avec succès")
    } catch (error) {
      console.error("Upload error:", error)
      if (error instanceof ApiRequestError) {
        toast.error(error.message)
      } else {
        toast.error("Erreur lors du téléversement")
      }
    } finally {
      setUploading(false)
      setProgress(0)
    }
  }

  const handleDocDelete = async (
    field: keyof ProfileForm
  ) => {
    const doc = form[field] as UploadedCv | null | undefined
    if (!doc) return
    try {
      await documentsApi.delete(doc.id)
      updateField(field, null)
      if (field === "cv_doc" || field === "doctorat_doc" || field === "habilitation_doc" || field === "arrete_doc" || field === "demande_doc") {
        setUploadErrors((prev) => ({ ...prev, [field]: undefined }))
      }
      toast.success("Document supprimé")
    } catch {
      toast.error("Erreur lors de la suppression")
    }
  }

  const getTimezoneLabel = (date: Date): string => {
    const offsetMinutes = -date.getTimezoneOffset()
    const sign = offsetMinutes >= 0 ? "+" : "-"
    const abs = Math.abs(offsetMinutes)
    const hours = Math.floor(abs / 60)
    const minutes = abs % 60
    if (minutes === 0) return `GMT${sign}${hours}`
    return `GMT${sign}${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`
  }

  const clearSignature = () => {
    const canvas = signatureCanvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext("2d")
    if (!ctx) return
    ctx.clearRect(0, 0, canvas.width, canvas.height)
    setHasSignature(false)
    setUploadErrors((prev) => ({ ...prev, engagement_honneur: undefined }))
  }

  const clearDemandeSignature = () => {
    const canvas = demandeSignatureCanvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext("2d")
    if (!ctx) return
    ctx.clearRect(0, 0, canvas.width, canvas.height)
    setHasDemandeSignature(false)
    setUploadErrors((prev) => ({ ...prev, demande_signature: undefined }))
  }

  const getSignaturePoint = (event: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = signatureCanvasRef.current
    if (!canvas) return null
    const rect = canvas.getBoundingClientRect()
    // Account for canvas scaling (internal resolution vs displayed size)
    const scaleX = canvas.width / rect.width
    const scaleY = canvas.height / rect.height
    return { 
      x: (event.clientX - rect.left) * scaleX, 
      y: (event.clientY - rect.top) * scaleY 
    }
  }

  const handleSignaturePointerDown = (event: React.PointerEvent<HTMLCanvasElement>) => {
    event.preventDefault()
    const canvas = signatureCanvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext("2d", { willReadFrequently: false })
    const ctx = canvas.getContext("2d")
    const point = getSignaturePoint(event)
    if (!ctx || !point) return
    canvas.setPointerCapture(event.pointerId)
    ctx.lineWidth = 3
    ctx.lineWidth = 2.2
    ctx.lineCap = "round"
    ctx.lineJoin = "round"
    ctx.strokeStyle = "#0f172a"
    ctx.globalCompositeOperation = "source-over"
    ctx.beginPath()
    ctx.moveTo(point.x, point.y)
    hasSignatureDrawnRef.current = false
    setIsDrawingSignature(true)
  }

  const handleSignaturePointerMove = (event: React.PointerEvent<HTMLCanvasElement>) => {
    event.preventDefault()
    if (!isDrawingSignature) return
    const canvas = signatureCanvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext("2d")
    if (!ctx) return
    
    // Use coalesced events to capture all intermediate movements for smooth lines
    const events = event.getCoalescedEvents ? event.getCoalescedEvents() : [event]
    
    for (const coalescedEvent of events) {
      const point = getSignaturePoint(coalescedEvent as React.PointerEvent<HTMLCanvasElement>)
      if (point) {
        ctx.lineTo(point.x, point.y)
      }
    const point = getSignaturePoint(event)
    if (point) {
      ctx.lineTo(point.x, point.y)
      ctx.stroke()
    }
    ctx.stroke()
    
    // Only update state once, not on every move
    if (!hasSignature) setHasSignature(true)
    hasSignatureDrawnRef.current = true
  }

  const handleSignaturePointerUp = (event: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = signatureCanvasRef.current
    if (!canvas) return
    if (canvas.hasPointerCapture(event.pointerId)) {
      canvas.releasePointerCapture(event.pointerId)
    }
    if (hasSignatureDrawnRef.current) {
      setHasSignature(true)
    }
    setIsDrawingSignature(false)
  }

  const getDemandeSignaturePoint = (event: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = demandeSignatureCanvasRef.current
    if (!canvas) return null
    const rect = canvas.getBoundingClientRect()
    // Account for canvas scaling (internal resolution vs displayed size)
    const scaleX = canvas.width / rect.width
    const scaleY = canvas.height / rect.height
    return { 
      x: (event.clientX - rect.left) * scaleX, 
      y: (event.clientY - rect.top) * scaleY 
    }
  }

  const handleDemandeSignaturePointerDown = (event: React.PointerEvent<HTMLCanvasElement>) => {
    event.preventDefault()
    const canvas = demandeSignatureCanvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext("2d", { willReadFrequently: false })
    const ctx = canvas.getContext("2d")
    const point = getDemandeSignaturePoint(event)
    if (!ctx || !point) return
    canvas.setPointerCapture(event.pointerId)
    ctx.lineWidth = 3
    ctx.lineWidth = 2.2
    ctx.lineCap = "round"
    ctx.lineJoin = "round"
    ctx.strokeStyle = "#0f172a"
    ctx.globalCompositeOperation = "source-over"
    ctx.beginPath()
    ctx.moveTo(point.x, point.y)
    hasDemandeSignatureDrawnRef.current = false
    setIsDrawingDemandeSignature(true)
  }

  const handleDemandeSignaturePointerMove = (event: React.PointerEvent<HTMLCanvasElement>) => {
    event.preventDefault()
    if (!isDrawingDemandeSignature) return
    const canvas = demandeSignatureCanvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext("2d")
    if (!ctx) return
    
    // Use coalesced events to capture all intermediate movements for smooth lines
    const events = event.getCoalescedEvents ? event.getCoalescedEvents() : [event]
    
    for (const coalescedEvent of events) {
      const point = getDemandeSignaturePoint(coalescedEvent as React.PointerEvent<HTMLCanvasElement>)
      if (point) {
        ctx.lineTo(point.x, point.y)
      }
    const point = getDemandeSignaturePoint(event)
    if (point) {
      ctx.lineTo(point.x, point.y)
      ctx.stroke()
    }
    ctx.stroke()
    
    // Only update state once, not on every move
    if (!hasDemandeSignature) setHasDemandeSignature(true)
    hasDemandeSignatureDrawnRef.current = true
  }

  const handleDemandeSignaturePointerUp = (event: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = demandeSignatureCanvasRef.current
    if (!canvas) return
    if (canvas.hasPointerCapture(event.pointerId)) {
      canvas.releasePointerCapture(event.pointerId)
    }
    if (hasDemandeSignatureDrawnRef.current) {
      setHasDemandeSignature(true)
    }
    setIsDrawingDemandeSignature(false)
  }

  const handleValidateSignature = async () => {
    if (!hasSignature || !signatureCanvasRef.current) {
      setUploadErrors((prev) => ({
        ...prev,
        engagement_honneur: "Veuillez signer dans la zone prévue avant validation.",
      }))
      return
    }

    setEngagementGenerating(true)
    try {
      const { jsPDF } = await import("jspdf")
      const QRCode = (await import("qrcode")).default
      const CryptoJS = (await import("crypto-js")).default
      const doc = new jsPDF({ unit: "pt", format: "a4" })

      const now = new Date()
      const timezone = getTimezoneLabel(now)
      const signatureImage = signatureCanvasRef.current.toDataURL("image/png")
      const pageWidth = doc.internal.pageSize.getWidth()
      const pageHeight = doc.internal.pageSize.getHeight()
      const leftX = 60
      const rightX = 210
      const infoMaxWidth = pageWidth - rightX - 60
      let y = 70

      try {
        const logoCandidates = ["https://code212.uca.ma/logo/uca.png", "/uca-logo.png", "/uca.jpg"]
        for (const logoSrc of logoCandidates) {
          const response = await fetch(logoSrc, { cache: "force-cache" })
          if (!response.ok) continue
          const blob = await response.blob()
          const dataUrl = await new Promise<string>((resolve, reject) => {
            const reader = new FileReader()
            reader.onerror = () => reject(new Error("logo-read-error"))
            reader.onload = () => resolve(String(reader.result))
            reader.readAsDataURL(blob)
          })
          const format = blob.type.includes("jpeg") || blob.type.includes("jpg") ? "JPEG" : "PNG"
          const logoWidth = 74
          const logoHeight = 74
          doc.addImage(dataUrl, format, (pageWidth - logoWidth) / 2, y, logoWidth, logoHeight)
          y += 92
          break
        }
      } catch {
        // Ignore logo failure.
      }

      doc.setFont("helvetica", "bold")
      doc.setFontSize(12)
      doc.text("Université Cadi Ayyad", pageWidth / 2, y, { align: "center" })
      y += 30
      doc.setFontSize(16)
      doc.text("ENGAGEMENT SUR L'HONNEUR", pageWidth / 2, y, { align: "center" })
      y += 28

      const writeInfoRow = (label: string, value: string) => {
        doc.setFont("helvetica", "bold")
        doc.setFontSize(11)
        doc.text(`${label}:`, leftX, y)
        doc.setFont("helvetica", "normal")
        const valueLines = doc.splitTextToSize(value || "", infoMaxWidth)
        doc.text(valueLines, rightX, y)
        y += Math.max(22, valueLines.length * 15)
      }

      writeInfoRow("Nom", form.nom || "")
      writeInfoRow("Prénom", form.prenom || "")
      writeInfoRow("Établissement", form.etablissement || "")
      writeInfoRow("Spécialité", form.specialite || "")

      y += 12
      doc.setFont("helvetica", "normal")
      doc.setFontSize(11)
      const declaration =
        `Je soussigné(e), ${form.nom || ""} ${form.prenom || ""}, certifie sur l'honneur que les informations et documents fournis dans le cadre de ma candidature au grade de Professeur de l'Enseignement Supérieur (PES) sont exacts, authentiques et complets.`
      const declarationLines = doc.splitTextToSize(declaration, pageWidth - 120)
      doc.text(declarationLines, leftX, y)
      y += declarationLines.length * 16 + 24

      doc.setFont("helvetica", "bold")
      doc.text("Signature du candidat", leftX, y)
      y += 14
      doc.addImage(signatureImage, "PNG", leftX, y, 180, 64)
      y += 74
      doc.setFont("helvetica", "normal")
      doc.text(`${form.nom || ""} ${form.prenom || ""}`.trim() || "-", leftX, y)
      y += 16
      doc.text(`Date et heure de signature : ${now.toLocaleString("fr-FR")}`, leftX, y)

      const timestampTop = pageHeight - 175
      doc.setFont("helvetica", "bold")
      doc.setFontSize(11)
      doc.text("Horodatage officiel", leftX, timestampTop)
      doc.setFont("helvetica", "normal")
      doc.setFontSize(10)
      doc.text(`Date : ${now.toLocaleDateString("fr-FR", { day: "2-digit", month: "long", year: "numeric" })}`, leftX, timestampTop + 18)
      doc.text(`Heure : ${now.toLocaleTimeString("fr-FR", { hour12: false })}`, leftX, timestampTop + 34)
      doc.text(`Fuseau horaire : ${timezone}`, leftX, timestampTop + 50)

      const hashPayload = JSON.stringify({
        source: "Plateforme PES - Université Cadi Ayyad",
        document: "engagement_sur_honneur",
        generated_at: now.toISOString(),
        nom: form.nom || "",
        prenom: form.prenom || "",
        cin: form.cin || "",
      })
      const hash = CryptoJS.SHA256(hashPayload).toString(CryptoJS.enc.Hex).toUpperCase()

      const qrPayload = JSON.stringify({
        source: "Plateforme PES - Université Cadi Ayyad",
        document: "engagement_sur_honneur",
        generated_at: now.toISOString(),
        nom: form.nom || "",
        prenom: form.prenom || "",
        cin: form.cin || "",
        hash,
      })
      const qrDataUrl = await QRCode.toDataURL(qrPayload, { width: 96, margin: 1, errorCorrectionLevel: "M" })
      const qrSize = 78
      doc.addImage(qrDataUrl, "PNG", pageWidth - 60 - qrSize, pageHeight - 120, qrSize, qrSize)
      doc.setFontSize(8)
      doc.text("Vérification plateforme", pageWidth - 60 - qrSize - 2, pageHeight - 30)

      doc.setDrawColor(215, 215, 215)
      doc.line(leftX, pageHeight - 48, pageWidth - 60, pageHeight - 48)
      doc.setFont("helvetica", "normal")
      doc.setFontSize(8)
      doc.text("Université Cadi Ayyad – Plateforme de candidature PES", leftX, pageHeight - 32)
      const hashLines = doc.splitTextToSize(`Hash de vérification : ${hash}`, pageWidth - 120)
      doc.text(hashLines, leftX, pageHeight - 20)

      const blob = doc.output("blob")
      const url = URL.createObjectURL(blob)
      if (engagementDoc?.url) {
        URL.revokeObjectURL(engagementDoc.url)
      }
      setEngagementDoc({
        blob,
        url,
        fileName: `engagement-sur-honneur-signe-${(form.nom || "candidat").toLowerCase().replace(/\s+/g, "-")}.pdf`,
        hash,
        generatedAt: now.toISOString(),
      })
      updateField("engagement_honneur", true)
      setUploadErrors((prev) => ({ ...prev, engagement_honneur: undefined }))
      toast.success("Document signé électroniquement avec succès.")
    } catch {
      updateField("engagement_honneur", false)
      toast.error("Impossible de générer l'engagement signé.")
    } finally {
      setEngagementGenerating(false)
    }
  }

  const handleDeleteEngagementDoc = () => {
    if (engagementDoc?.url) {
      URL.revokeObjectURL(engagementDoc.url)
    }
    setEngagementDoc(null)
    updateField("engagement_honneur", false)
    clearSignature()
  }

  const handleDownloadDemandePdf = async () => {
    setDemandeGenerating(true)
    try {
      const { jsPDF } = await import("jspdf")
      const doc = new jsPDF({ unit: "pt", format: "a4" })
      const QRCode = (await import("qrcode")).default

      const pageWidth = doc.internal.pageSize.getWidth()
      const pageHeight = doc.internal.pageSize.getHeight()
      const leftX = 60
      let y = 64
      const generatedAt = new Date()

      try {
        const logoCandidates = [
          "https://code212.uca.ma/logo/uca.png",
          "/uca-logo.png",
          "/uca.jpg",
        ]
        for (const logoSrc of logoCandidates) {
          const logoResponse = await fetch(logoSrc, { cache: "force-cache" })
          if (!logoResponse.ok) continue
          const logoBlob = await logoResponse.blob()
          const logoDataUrl = await new Promise<string>((resolve, reject) => {
            const reader = new FileReader()
            reader.onerror = () => reject(new Error("logo-read-error"))
            reader.onload = () => resolve(String(reader.result))
            reader.readAsDataURL(logoBlob)
          })
          const imageFormat = logoBlob.type.includes("jpeg") || logoBlob.type.includes("jpg") ? "JPEG" : "PNG"
          const logoWidth = 66
          const logoHeight = 66
          doc.addImage(logoDataUrl, imageFormat, (pageWidth - logoWidth) / 2, y, logoWidth, logoHeight)
          y += 84
          break
        }
      } catch {
        // Keep generation functional without logo.
      }

      doc.setFont("helvetica", "bold")
      doc.setFontSize(12)
      doc.text("Université Cadi Ayyad", pageWidth / 2, y, { align: "center" })
      y += 34

      doc.setFont("helvetica", "bold")
      doc.setFontSize(12)
      doc.text("Demande adressée au Président de l'Université", pageWidth / 2, y, { align: "center" })
      y += 34

      doc.setFont("helvetica", "normal")
      doc.setFontSize(11)
      doc.text("À Monsieur le Président de l'Université Cadi Ayyad", leftX, y)
      y += 34

      const dateSoutenance = form.date_recrutement_es
        ? new Date(form.date_recrutement_es).toLocaleDateString("fr-FR", {
            day: "2-digit",
            month: "long",
            year: "numeric",
          })
        : "................................"

      const paragraph1 =
        `Je soussigné(e) ${form.nom || ""} ${form.prenom || ""}, titulaire de la CNI n° ${form.cin || ""}, ` +
        `enseignant(e) à ${form.etablissement || "................................"}, spécialité ${form.specialite || "................................"}, ` +
        "ai l'honneur de solliciter l'acceptation de ma candidature au passage au grade de Professeur de l'Enseignement Supérieur."
      const paragraph2 =
        `Je tiens à porter à votre connaissance que j'exerce actuellement mes fonctions en qualité d'enseignant habilité à l'Université Cadi Ayyad depuis ${dateSoutenance} ` +
        "et que je remplis l'ensemble des conditions énoncées dans l'arrêté d'ouverture de la candidature, comme en attestent les documents joints au présent dossier."
      const paragraph3 =
        "Dans l'attente de votre réponse, veuillez agréer, Monsieur le Président, l'expression de mes salutations les plus respectueuses."

      const lines1 = doc.splitTextToSize(paragraph1, pageWidth - 120)
      doc.text(lines1, leftX, y)
      y += lines1.length * 16 + 12

      const lines2 = doc.splitTextToSize(paragraph2, pageWidth - 120)
      doc.text(lines2, leftX, y)
      y += lines2.length * 16 + 12

      const lines3 = doc.splitTextToSize(paragraph3, pageWidth - 120)
      doc.text(lines3, leftX, y)
      y += lines3.length * 16 + 22

      const dateLabel = new Date().toLocaleDateString("fr-FR", {
        day: "2-digit",
        month: "long",
        year: "numeric",
      })
      doc.text(`Fait à ${form.ville || "................................"}, le ${dateLabel}`, leftX, y)
      y += 46

      doc.setFont("helvetica", "bold")
      doc.text("Signature du candidat", pageWidth - 180, y)

      try {
        const qrPayload = JSON.stringify({
          source: "Plateforme PES - Université Cadi Ayyad",
          document: "demande_adressee_au_president",
          generated_at: generatedAt.toISOString(),
          nom: form.nom || "",
          prenom: form.prenom || "",
          cin: form.cin || "",
          etablissement: form.etablissement || "",
          specialite: form.specialite || "",
        })
        const qrDataUrl = await QRCode.toDataURL(qrPayload, {
          width: 96,
          margin: 1,
          errorCorrectionLevel: "M",
        })
        const qrSize = 78
        const qrX = pageWidth - 60 - qrSize
        const qrY = pageHeight - 120
        doc.addImage(qrDataUrl, "PNG", qrX, qrY, qrSize, qrSize)
        doc.setFont("helvetica", "normal")
        doc.setFontSize(8)
        doc.text("Vérification plateforme", qrX - 2, qrY + qrSize + 12)
      } catch {
        // Keep PDF generation functional even if QR generation fails.
      }

      const fileName = "demande_president_universite.pdf"
      const blob = doc.output("blob")
      const url = URL.createObjectURL(blob)
      const a = document.createElement("a")
      a.href = url
      a.download = fileName
      document.body.appendChild(a)
      a.click()
      a.remove()
      setTimeout(() => URL.revokeObjectURL(url), 60_000)
    } catch {
      toast.error("Impossible de générer la demande adressée au Président")
    } finally {
      setDemandeGenerating(false)
    }
  }

  const handleValidateDemandeSignature = async () => {
    if (!hasDemandeSignature || !demandeSignatureCanvasRef.current) {
      setUploadErrors((prev) => ({
        ...prev,
        demande_signature: "Veuillez signer la demande avant validation.",
      }))
      return
    }

    setDemandeGenerating(true)
    try {
      const { jsPDF } = await import("jspdf")
      const QRCode = (await import("qrcode")).default
      const CryptoJS = (await import("crypto-js")).default
      const doc = new jsPDF({ unit: "pt", format: "a4" })

      const pageWidth = doc.internal.pageSize.getWidth()
      const pageHeight = doc.internal.pageSize.getHeight()
      const leftX = 60
      let y = 64
      const generatedAt = new Date()
      const timezone = getTimezoneLabel(generatedAt)
      const signatureImage = demandeSignatureCanvasRef.current.toDataURL("image/png")

      try {
        const logoCandidates = ["https://code212.uca.ma/logo/uca.png", "/uca-logo.png", "/uca.jpg"]
        for (const logoSrc of logoCandidates) {
          const logoResponse = await fetch(logoSrc, { cache: "force-cache" })
          if (!logoResponse.ok) continue
          const logoBlob = await logoResponse.blob()
          const logoDataUrl = await new Promise<string>((resolve, reject) => {
            const reader = new FileReader()
            reader.onerror = () => reject(new Error("logo-read-error"))
            reader.onload = () => resolve(String(reader.result))
            reader.readAsDataURL(logoBlob)
          })
          const imageFormat = logoBlob.type.includes("jpeg") || logoBlob.type.includes("jpg") ? "JPEG" : "PNG"
          const logoWidth = 66
          const logoHeight = 66
          doc.addImage(logoDataUrl, imageFormat, (pageWidth - logoWidth) / 2, y, logoWidth, logoHeight)
          y += 84
          break
        }
      } catch {
        // Keep generation functional without logo.
      }

      doc.setFont("helvetica", "bold")
      doc.setFontSize(12)
      doc.text("Université Cadi Ayyad", pageWidth / 2, y, { align: "center" })
      y += 34
      doc.text("Demande adressée au Président de l'Université", pageWidth / 2, y, { align: "center" })
      y += 34

      doc.setFont("helvetica", "normal")
      doc.setFontSize(11)
      doc.text("À Monsieur le Président de l'Université Cadi Ayyad", leftX, y)
      y += 34

      const dateSoutenance = form.date_recrutement_es
        ? new Date(form.date_recrutement_es).toLocaleDateString("fr-FR", {
            day: "2-digit",
            month: "long",
            year: "numeric",
          })
        : "................................"

      const paragraph1 =
        `Je soussigné(e) ${form.nom || ""} ${form.prenom || ""}, titulaire de la CNI n° ${form.cin || ""}, ` +
        `enseignant(e) à ${form.etablissement || "................................"}, spécialité ${form.specialite || "................................"}, ` +
        "ai l'honneur de solliciter l'acceptation de ma candidature au passage au grade de Professeur de l'Enseignement Supérieur."
      const paragraph2 =
        `Je tiens à porter à votre connaissance que j'exerce actuellement mes fonctions en qualité d'enseignant habilité à l'Université Cadi Ayyad depuis ${dateSoutenance} ` +
        "et que je remplis l'ensemble des conditions énoncées dans l'arrêté d'ouverture de la candidature, comme en attestent les documents joints au présent dossier."
      const paragraph3 =
        "Dans l'attente de votre réponse, veuillez agréer, Monsieur le Président, l'expression de mes salutations les plus respectueuses."

      const lines1 = doc.splitTextToSize(paragraph1, pageWidth - 120)
      doc.text(lines1, leftX, y)
      y += lines1.length * 16 + 12
      const lines2 = doc.splitTextToSize(paragraph2, pageWidth - 120)
      doc.text(lines2, leftX, y)
      y += lines2.length * 16 + 12
      const lines3 = doc.splitTextToSize(paragraph3, pageWidth - 120)
      doc.text(lines3, leftX, y)
      y += lines3.length * 16 + 20

      const dateLabel = generatedAt.toLocaleDateString("fr-FR", { day: "2-digit", month: "long", year: "numeric" })
      doc.text(`Fait à ${form.ville || "................................"}, le ${dateLabel}`, leftX, y)
      y += 32
      doc.setFont("helvetica", "bold")
      doc.text("Signature du candidat", leftX, y)
      y += 14
      doc.addImage(signatureImage, "PNG", leftX, y, 180, 64)
      y += 74
      doc.setFont("helvetica", "normal")
      doc.text(`${form.nom || ""} ${form.prenom || ""}`.trim() || "-", leftX, y)
      y += 16
      doc.text(`Date et heure de signature : ${generatedAt.toLocaleString("fr-FR")}`, leftX, y)

      const timestampTop = pageHeight - 175
      doc.setFont("helvetica", "bold")
      doc.setFontSize(11)
      doc.text("Horodatage officiel", leftX, timestampTop)
      doc.setFont("helvetica", "normal")
      doc.setFontSize(10)
      doc.text(`Date : ${dateLabel}`, leftX, timestampTop + 18)
      doc.text(`Heure : ${generatedAt.toLocaleTimeString("fr-FR", { hour12: false })}`, leftX, timestampTop + 34)
      doc.text(`Fuseau horaire : ${timezone}`, leftX, timestampTop + 50)

      const hashPayload = JSON.stringify({
        source: "Plateforme PES - Université Cadi Ayyad",
        document: "demande_adressee_au_president",
        generated_at: generatedAt.toISOString(),
        nom: form.nom || "",
        prenom: form.prenom || "",
        cin: form.cin || "",
      })
      const hash = CryptoJS.SHA256(hashPayload).toString(CryptoJS.enc.Hex).toUpperCase()
      const qrDataUrl = await QRCode.toDataURL(
        JSON.stringify({
          source: "Plateforme PES - Université Cadi Ayyad",
          document: "demande_adressee_au_president",
          generated_at: generatedAt.toISOString(),
          nom: form.nom || "",
          prenom: form.prenom || "",
          cin: form.cin || "",
          hash,
        }),
        { width: 96, margin: 1, errorCorrectionLevel: "M" }
      )
      const qrSize = 78
      doc.addImage(qrDataUrl, "PNG", pageWidth - 60 - qrSize, pageHeight - 120, qrSize, qrSize)
      doc.setFontSize(8)
      doc.text("Vérification plateforme", pageWidth - 60 - qrSize - 2, pageHeight - 30)
      doc.setDrawColor(215, 215, 215)
      doc.line(leftX, pageHeight - 48, pageWidth - 60, pageHeight - 48)
      doc.text("Hash de vérification :", leftX, pageHeight - 32)
      const hashLines = doc.splitTextToSize(hash, pageWidth - 120)
      doc.text(hashLines, leftX, pageHeight - 20)

      const blob = doc.output("blob")
      const url = URL.createObjectURL(blob)
      if (demandeDoc?.url) {
        URL.revokeObjectURL(demandeDoc.url)
      }
      setDemandeDoc({
        blob,
        url,
        fileName: "demande_president_universite_signee.pdf",
        hash,
        generatedAt: generatedAt.toISOString(),
      })
      setUploadErrors((prev) => ({ ...prev, demande_signature: undefined, demande_doc: undefined }))
      toast.success("Document signé électroniquement avec succès.")
    } catch {
      toast.error("Impossible de générer la demande signée.")
    } finally {
      setDemandeGenerating(false)
    }
  }

  const handleDeleteDemandeGeneratedDoc = () => {
    if (demandeDoc?.url) {
      URL.revokeObjectURL(demandeDoc.url)
    }
    setDemandeDoc(null)
    clearDemandeSignature()
  }

  const validate = (): boolean => {
    const newErrors: Partial<Record<keyof ProfileForm, string>> = {}
    
    if (!form.nom) newErrors.nom = "Le nom est requis"
    if (!form.prenom) newErrors.prenom = "Le prénom est requis"
    if (!form.nom_ar) newErrors.nom_ar = "الاسم العائلي مطلوب"
    if (!form.prenom_ar) newErrors.prenom_ar = "الاسم الشخصي مطلوب"
    if (!form.cin) newErrors.cin = "Le CIN est requis"
    if (!form.date_naissance) newErrors.date_naissance = "La date de naissance est requise"
    if (!form.etablissement) newErrors.etablissement = "L&apos;établissement est requis"
    if (!form.ville) newErrors.ville = "La ville est requise"
    if (!form.departement) newErrors.departement = "Le département est requis"
    if (!form.grade_actuel) newErrors.grade_actuel = "Le grade est requis"
    if (!form.date_recrutement_es) newErrors.date_recrutement_es = "La date est requise"
    if (form.is_fonctionnaire === "oui" && !form.date_recrutement_fp) {
      newErrors.date_recrutement_fp = "La date de recrutement FP est requise"
    }
    if (!form.telephone) newErrors.telephone = "Le téléphone est requis"
    if (!form.specialite) newErrors.specialite = "La spécialité est requise"
    if (!form.demande_doc && !demandeDoc) {
      newErrors.demande_doc = "La demande signée adressée au Président est requise."
    }
    if (!form.engagement_honneur) {
      newErrors.engagement_honneur = "Vous devez accepter l'engagement sur l'honneur."
    }

    setErrors(newErrors)
    return Object.keys(newErrors).length === 0
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    
    if (!validate()) {
      toast.error("Veuillez corriger les erreurs avant de continuer")
      return
    }

    if (!form.cv_doc) {
      toast.error("Le CV au format PDF est obligatoire pour continuer")
      return
    }

    if (!form.doctorat_doc) {
      toast.error("La copie du diplôme de Doctorat d'État est obligatoire")
      return
    }

    if (!form.habilitation_doc) {
      toast.error("La copie du diplôme d'habilitation universitaire est obligatoire")
      return
    }

    if (!form.arrete_doc) {
      toast.error("La copie de l'arrêté de titularisation est obligatoire")
      return
    }

    if (!form.demande_doc && !demandeDoc) {
      toast.error("La demande signée adressée au Président de l'Université est obligatoire")
      return
    }

    if (!engagementDoc) {
      toast.error("L'engagement sur l'honneur doit être signé dans la plateforme")
      return
    }

    setLoading(true)
    try {
      await profileApi.saveProfile({
        nom: form.nom,
        prenom: form.prenom,
        nom_ar: form.nom_ar,
        prenom_ar: form.prenom_ar,
        cin: form.cin,
        date_naissance: form.date_naissance,
        etablissement: form.etablissement,
        ville: form.ville,
        departement: form.departement,
        grade_actuel: form.grade_actuel,
        date_recrutement_es: form.date_recrutement_es,
        date_recrutement_fp: form.is_fonctionnaire === "oui" ? form.date_recrutement_fp : null,
        numero_som: form.numero_som || null,
        telephone: form.telephone,
        specialite: form.specialite,
        a_demande_avancement: false,
        a_dossier_en_cours: false,
      })
      clearDraft() // Clear localStorage draft on successful save
      toast.success("Profil enregistré avec succès")
      router.push("/candidat/candidature/enseignements")
    } catch (error) {
      if (error instanceof ApiRequestError) {
        if (error.errors) {
          const firstError = Object.values(error.errors)[0]?.[0]
          toast.error(firstError || error.message)
        } else {
          toast.error(error.message)
        }
      } else {
        toast.error("Erreur lors de l&apos;enregistrement")
      }
    } finally {
      setLoading(false)
    }
  }

  if (initialLoading) {
    return (
      <div className="flex min-h-100 items-center justify-center">
        <IconLoader2 className="size-8 animate-spin" />
      </div>
    )
  }

  const completedDocumentsCount = [form.cv_doc, form.doctorat_doc, form.habilitation_doc, form.arrete_doc].filter(Boolean).length
  const allRequiredDocumentsCompleted = completedDocumentsCount === 4
  const completedAdministrativeCount = [form.demande_doc || demandeDoc, engagementDoc].filter(Boolean).length
  const allAdministrativeCompleted = completedAdministrativeCount === 2

  return (
    <div className="space-y-6 p-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Étape 1 : Profil et Formulaire</h1>
          <p className="text-muted-foreground mt-1">
            Renseignez vos informations personnelles pour la candidature.
          </p>
        </div>
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          {saving ? (
            <>
              <IconLoader2 className="size-4 animate-spin" />
              Sauvegarde...
            </>
          ) : lastSaved ? (
            <>
              <IconCheck className="size-4 text-green-600" />
              Sauvegardé à {lastSaved.toLocaleTimeString("fr-FR")}
            </>
          ) : null}
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Personal Information */}
        <Card>
          <CardHeader>
            <CardTitle>Informations personnelles</CardTitle>
            <CardDescription>
              Certaines informations sont pré-remplies via votre compte Google.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="nom">Nom <span className="text-red-500">*</span></Label>
              <Input
                id="nom"
                value={form.nom}
                onChange={(e) => updateField("nom", e.target.value)}
                className={errors.nom ? "border-red-500" : ""}
              />
              {errors.nom && <p className="text-xs text-red-500">{errors.nom}</p>}
            </div>
            <div className="space-y-2">
              <Label htmlFor="prenom">Prénom <span className="text-red-500">*</span></Label>
              <Input
                id="prenom"
                value={form.prenom}
                onChange={(e) => updateField("prenom", e.target.value)}
                className={errors.prenom ? "border-red-500" : ""}
              />
              {errors.prenom && <p className="text-xs text-red-500">{errors.prenom}</p>}
            </div>

            <div className="space-y-2">
              <Label htmlFor="nom_ar" className="flex justify-end w-full gap-1">
                <span className="text-red-500">*</span>
                <span>الاسم العائلي</span>
              </Label>
              <Input
                id="nom_ar"
                dir="rtl"
                value={form.nom_ar}
                onChange={(e) => updateField("nom_ar", e.target.value)}
                className={errors.nom_ar ? "border-red-500 text-right" : "text-right"}
              />
              {errors.nom_ar && <p className="text-xs text-red-500 text-right">{errors.nom_ar}</p>}
            </div>
            <div className="space-y-2">
              <Label htmlFor="prenom_ar" className="flex justify-end w-full gap-1">
                <span className="text-red-500">*</span>
                <span>الاسم الشخصي</span>
              </Label>
              <Input
                id="prenom_ar"
                dir="rtl"
                value={form.prenom_ar}
                onChange={(e) => updateField("prenom_ar", e.target.value)}
                className={errors.prenom_ar ? "border-red-500 text-right" : "text-right"}
              />
              {errors.prenom_ar && <p className="text-xs text-red-500 text-right">{errors.prenom_ar}</p>}
            </div>

            <div className="space-y-2">
              <Label htmlFor="cin">CIN (N° Carte d&apos;Identité Nationale) <span className="text-red-500">*</span></Label>
              <Input
                id="cin"
                value={form.cin}
                onChange={(e) => updateField("cin", e.target.value)}
                className={errors.cin ? "border-red-500" : ""}
              />
              {errors.cin && <p className="text-xs text-red-500">{errors.cin}</p>}
            </div>

            <div className="space-y-2">
              <Label htmlFor="email">Email (Universitaire)</Label>
              <Input
                id="email"
                type="email"
                value={form.email}
                disabled
                className="bg-muted"
              />
            </div>
            <div className="md:col-span-2 grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="space-y-2">
                <Label htmlFor="date_naissance">Date de naissance <span className="text-red-500">*</span></Label>
                <Input
                  id="date_naissance"
                  type="date"
                  value={form.date_naissance}
                  onChange={(e) => updateField("date_naissance", e.target.value)}
                  className={errors.date_naissance ? "border-red-500" : ""}
                />
                {errors.date_naissance && <p className="text-xs text-red-500">{errors.date_naissance}</p>}
              </div>
              <div className="space-y-2">
                <Label htmlFor="telephone">Téléphone <span className="text-red-500">*</span></Label>
                <Input
                  id="telephone"
                  type="tel"
                  placeholder="+212 6XX XXX XXX"
                  value={form.telephone}
                  onChange={(e) => updateField("telephone", e.target.value)}
                  className={errors.telephone ? "border-red-500" : ""}
                />
                {errors.telephone && <p className="text-xs text-red-500">{errors.telephone}</p>}
              </div>
              <div className="space-y-2">
                <Label htmlFor="numero_som">Numéro SOM <span className="text-red-500">*</span></Label>
                <Input
                  id="numero_som"
                  value={form.numero_som}
                  onChange={(e) => updateField("numero_som", e.target.value)}
                  className={errors.numero_som ? "border-red-500" : ""}
                />
                {errors.numero_som && <p className="text-xs text-red-500">{errors.numero_som}</p>}
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Professional Information */}
        <Card>
          <CardHeader>
            <CardTitle>Informations professionnelles</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
              <div className="space-y-2 md:col-span-3">
                <Label htmlFor="ville">Ville <span className="text-red-500">*</span></Label>
                <Select value={form.ville} onValueChange={(v) => updateField("ville", v)}>
                  <SelectTrigger className={`w-full min-w-0 ${errors.ville ? "border-red-500" : ""}`}>
                    <SelectValue placeholder="Sélectionner une ville" />
                  </SelectTrigger>
                  <SelectContent>
                    {VILLES.map((ville) => (
                      <SelectItem key={ville} value={ville}>{ville}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {errors.ville && <p className="text-xs text-red-500">{errors.ville}</p>}
              </div>
              <div className="space-y-2 md:col-span-6">
                <Label htmlFor="etablissement">Établissement <span className="text-red-500">*</span></Label>
                <Select
                  value={form.etablissement}
                  onValueChange={(v) => updateField("etablissement", v)}
                  disabled={!form.ville}
                >
                  <SelectTrigger className={`w-full min-w-0 ${errors.etablissement ? "border-red-500" : ""}`}>
                    <SelectValue placeholder={form.ville ? "Sélectionner un établissement" : "Sélectionnez d'abord une ville"} />
                  </SelectTrigger>
                  <SelectContent>
                    {(UNIVERSITES_PAR_VILLE[form.ville] || []).map((univ) => (
                      <SelectItem key={univ} value={univ}>{univ}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {errors.etablissement && <p className="text-xs text-red-500">{errors.etablissement}</p>}
              </div>
              <div className="space-y-2 md:col-span-3">
                <Label htmlFor="departement">Département <span className="text-red-500">*</span></Label>
                <Input
                  id="departement"
                  value={form.departement}
                  onChange={(e) => updateField("departement", e.target.value)}
                  className={errors.departement ? "border-red-500" : ""}
                />
                {errors.departement && <p className="text-xs text-red-500">{errors.departement}</p>}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
              <div className="space-y-2">
                <Label htmlFor="specialite">Spécialité <span className="text-red-500">*</span></Label>
                <Select value={form.specialite} onValueChange={(v) => updateField("specialite", v)}>
                  <SelectTrigger className={`w-full min-w-0 ${errors.specialite ? "border-red-500" : ""}`}>
                    <SelectValue placeholder="Sélectionner une spécialité" />
                  </SelectTrigger>
                  <SelectContent>
                    {SPECIALITES.map((spec) => (
                      <SelectItem key={spec} value={spec}>{spec}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {errors.specialite && <p className="text-xs text-red-500">{errors.specialite}</p>}
              </div>
              <div className="space-y-2">
                <Label htmlFor="grade_actuel">Grade actuel <span className="text-red-500">*</span></Label>
                <Select value={form.grade_actuel} onValueChange={(v) => updateField("grade_actuel", v)}>
                  <SelectTrigger className={`w-full min-w-0 ${errors.grade_actuel ? "border-red-500" : ""}`}>
                    <SelectValue placeholder="Sélectionner un grade" />
                  </SelectTrigger>
                  <SelectContent>
                    {GRADE_OPTIONS.map((grade) => (
                      <SelectItem key={grade} value={grade}>{grade}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {errors.grade_actuel && <p className="text-xs text-red-500">{errors.grade_actuel}</p>}
              </div>
              <div className="space-y-2">
                <Label htmlFor="date_recrutement_es">
                  Date de recrutement <span className="text-red-500">*</span>
                </Label>
                <Input
                  id="date_recrutement_es"
                  type="date"
                  value={form.date_recrutement_es}
                  onChange={(e) => updateField("date_recrutement_es", e.target.value)}
                  className={errors.date_recrutement_es ? "border-red-500" : ""}
                />
                {errors.date_recrutement_es && <p className="text-xs text-red-500">{errors.date_recrutement_es}</p>}
              </div>
              <div className="space-y-2">
                <Label htmlFor="date_soutenance_habilitation">
                  Date de soutenance d&apos;habilitation
                </Label>
                <Input
                  id="date_soutenance_habilitation"
                  type="date"
                  value={form.date_soutenance_habilitation}
                  onChange={(e) => updateField("date_soutenance_habilitation", e.target.value)}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <div className="space-y-3 md:col-start-1">
                <Label className="whitespace-nowrap">
                  Fonctionnaire avant le recrutement en enseignement Supérieur ? <span className="text-red-500">*</span>
                </Label>
                <div className="flex h-10 items-center gap-6">
                  <div className="flex items-center space-x-2">
                    <input
                      type="radio"
                      id="non"
                      name="is_fonctionnaire"
                      value="non"
                      checked={form.is_fonctionnaire === "non"}
                      onChange={(e) => updateField("is_fonctionnaire", e.target.value)}
                      className="size-4 accent-primary"
                    />
                    <Label htmlFor="non" className="cursor-pointer">Non</Label>
                  </div>
                  <div className="flex items-center space-x-2">
                    <input
                      type="radio"
                      id="oui"
                      name="is_fonctionnaire"
                      value="oui"
                      checked={form.is_fonctionnaire === "oui"}
                      onChange={(e) => updateField("is_fonctionnaire", e.target.value)}
                      className="size-4 accent-primary"
                    />
                    <Label htmlFor="oui" className="cursor-pointer">Oui</Label>
                  </div>
                </div>
              </div>

              {form.is_fonctionnaire === "oui" && (
                <div className="space-y-2 md:col-start-3">
                  <Label htmlFor="date_recrutement_fp">
                    Date de recrutement à la fonction publique <span className="text-red-500">*</span>
                  </Label>
                  <Input
                    id="date_recrutement_fp"
                    type="date"
                    value={form.date_recrutement_fp}
                    onChange={(e) => updateField("date_recrutement_fp", e.target.value)}
                    className={errors.date_recrutement_fp ? "border-red-500" : ""}
                  />
                  {errors.date_recrutement_fp && <p className="text-xs text-red-500">{errors.date_recrutement_fp}</p>}
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Documents Obligatoires</CardTitle>
            <CardDescription>
              Téléversez les copies des 4 documents obligatoires au format PDF (taille maximale: 10 MB par fichier).
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex flex-col gap-3 rounded-lg border bg-muted/30 p-3 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-sm font-medium">Documents complétés : {completedDocumentsCount} / 4</p>
              <div className="w-full sm:w-56">
                <Progress value={(completedDocumentsCount / 4) * 100} className="h-2" />
              </div>
            </div>
            {allRequiredDocumentsCompleted && (
              <div className="rounded-lg border border-green-500/30 bg-green-50 p-3 text-sm font-medium text-green-700 dark:bg-green-950/30 dark:text-green-300">
                Tous les documents obligatoires ont été téléversés.
              </div>
            )}

            <div className="grid gap-4 lg:grid-cols-4">
              <UploadCard
                id="cv-upload"
                title="CV actualisé"
                uploadedFile={form.cv_doc}
                uploading={uploadingCv}
                progress={cvProgress}
                error={uploadErrors.cv_doc}
                onUpload={(file) => uploadDocument(file, "profile_pdf", "cv_doc", setUploadingCv, setCvProgress, form.cv_doc)}
                onDelete={() => handleDocDelete("cv_doc")}
                onPreview={() => form.cv_doc && setPreviewDocument(form.cv_doc)}
              />

              <UploadCard
                id="doctorat-upload"
                title="Diplôme de Doctorat"
                uploadedFile={form.doctorat_doc}
                uploading={uploadingDoctorat}
                progress={doctoratProgress}
                error={uploadErrors.doctorat_doc}
                onUpload={(file) => uploadDocument(file, "diplome_doctorat", "doctorat_doc", setUploadingDoctorat, setDoctoratProgress, form.doctorat_doc)}
                onDelete={() => handleDocDelete("doctorat_doc")}
                onPreview={() => form.doctorat_doc && setPreviewDocument(form.doctorat_doc)}
              />

              <UploadCard
                id="habilitation-upload"
                title="Diplôme d'Habilitation"
                uploadedFile={form.habilitation_doc}
                uploading={uploadingHabilitation}
                progress={habilitationProgress}
                error={uploadErrors.habilitation_doc}
                onUpload={(file) => uploadDocument(file, "diplome_habilitation", "habilitation_doc", setUploadingHabilitation, setHabilitationProgress, form.habilitation_doc)}
                onDelete={() => handleDocDelete("habilitation_doc")}
                onPreview={() => form.habilitation_doc && setPreviewDocument(form.habilitation_doc)}
              />

              <UploadCard
                id="arrete-upload"
                title="Arrêté de titularisation"
                uploadedFile={form.arrete_doc}
                uploading={uploadingArrete}
                progress={arreteProgress}
                error={uploadErrors.arrete_doc}
                onUpload={(file) => uploadDocument(file, "arrete_titularisation", "arrete_doc", setUploadingArrete, setArreteProgress, form.arrete_doc)}
                onDelete={() => handleDocDelete("arrete_doc")}
                onPreview={() => form.arrete_doc && setPreviewDocument(form.arrete_doc)}
              />
            </div>
          </CardContent>
        </Card>

      <Card>
        <CardHeader>
          <CardTitle>Documents administratifs</CardTitle>
          <CardDescription>
            Signature électronique intégrée automatiquement au document avec horodatage officiel.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Signature électronique du candidat</CardTitle>
                <CardDescription>Demande au Président (souris ou tactile)</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                <canvas
                  ref={demandeSignatureCanvasRef}
                  width={640}
                  height={180}
                  className="h-[160px] w-full touch-none rounded-md border bg-white"
                  onPointerDown={handleDemandeSignaturePointerDown}
                  onPointerMove={handleDemandeSignaturePointerMove}
                  onPointerUp={handleDemandeSignaturePointerUp}
                  onPointerLeave={handleDemandeSignaturePointerUp}
                />
                <div className="flex gap-2">
                  <Button type="button" variant="outline" onClick={clearDemandeSignature}>
                    Effacer la signature
                  </Button>
                  <Button type="button" onClick={handleValidateDemandeSignature} disabled={demandeGenerating}>
                    {demandeGenerating ? "Validation..." : "Valider la signature"}
                  </Button>
                </div>
                {uploadErrors.demande_signature && <p className="text-xs font-medium text-red-600">{uploadErrors.demande_signature}</p>}
              </CardContent>
            </Card>

            <Card className={demandeDoc ? "border-green-600 bg-green-50/40" : ""}>
              <CardHeader>
                <CardTitle className="text-base">
                  Document généré
                  {demandeDoc ? (
                    <span className="ml-2 text-sm font-medium text-green-700">✔ Généré</span>
                  ) : null}
                </CardTitle>
                <CardDescription>Demande signée - horodaté et validé</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {uploadErrors.demande_doc && (
                  <p className="text-xs font-medium text-red-600">{uploadErrors.demande_doc}</p>
                )}
                {demandeDoc && (
                  <div className="flex items-center gap-3 rounded-lg border p-3">
                    <IconFile className="size-5 text-primary" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{demandeDoc.fileName}</p>
                      <p className="text-xs text-muted-foreground">{formatBytes(demandeDoc.blob.size)}</p>
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      onClick={() => window.open(demandeDoc.url, "_blank", "noopener,noreferrer")}
                    >
                      <IconEye className="size-4" />
                    </Button>
                    <Button type="button" variant="ghost" size="icon" asChild>
                      <a href={demandeDoc.url} download={demandeDoc.fileName}>
                        <IconDownload className="size-4" />
                      </a>
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      onClick={handleDeleteDemandeGeneratedDoc}
                    >
                      <IconX className="size-4 text-red-500" />
                    </Button>
                  </div>
                )}
                {form.demande_doc && (
                  <div className="flex items-center gap-3 rounded-lg border p-3">
                    <IconFile className="size-5 text-primary" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{form.demande_doc.original_name}</p>
                      <p className="text-xs text-muted-foreground">{formatBytes(form.demande_doc.size)}</p>
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      onClick={() => setPreviewDocument(form.demande_doc!)}
                    >
                      <IconEye className="size-4" />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      onClick={() => handleDocDelete("demande_doc")}
                    >
                      <IconX className="size-4 text-red-500" />
                    </Button>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Signature électronique du candidat</CardTitle>
                <CardDescription>Engagement sur l'honneur (souris ou tactile)</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                <canvas
                  ref={signatureCanvasRef}
                  width={640}
                  height={180}
                  className="h-[160px] w-full touch-none rounded-md border bg-white"
                  onPointerDown={handleSignaturePointerDown}
                  onPointerMove={handleSignaturePointerMove}
                  onPointerUp={handleSignaturePointerUp}
                  onPointerLeave={handleSignaturePointerUp}
                />
                <div className="flex gap-2">
                  <Button type="button" variant="outline" onClick={clearSignature}>
                    Effacer la signature
                  </Button>
                  <Button type="button" onClick={handleValidateSignature} disabled={engagementGenerating}>
                    {engagementGenerating ? "Validation..." : "Valider la signature"}
                  </Button>
                </div>
                {uploadErrors.engagement_honneur && <p className="text-xs font-medium text-red-600">{uploadErrors.engagement_honneur}</p>}
              </CardContent>
            </Card>

            <Card className={engagementDoc ? "border-green-600 bg-green-50/40" : ""}>
              <CardHeader>
                <CardTitle className="text-base">
                  Document généré
                  {engagementDoc ? (
                    <span className="ml-2 text-sm font-medium text-green-700">✔ Généré</span>
                  ) : null}
                </CardTitle>
                <CardDescription>Engagement signé - horodaté et validé</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {errors.engagement_honneur && (
                  <p className="text-xs font-medium text-red-600">{errors.engagement_honneur}</p>
                )}
                {engagementDoc && (
                  <div className="flex items-center gap-3 rounded-lg border p-3">
                    <IconFile className="size-5 text-primary" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{engagementDoc.fileName}</p>
                      <p className="text-xs text-muted-foreground">{formatBytes(engagementDoc.blob.size)}</p>
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      onClick={() => window.open(engagementDoc.url, "_blank", "noopener,noreferrer")}
                    >
                      <IconEye className="size-4" />
                    </Button>
                    <Button type="button" variant="ghost" size="icon" asChild>
                      <a href={engagementDoc.url} download={engagementDoc.fileName}>
                        <IconDownload className="size-4" />
                      </a>
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      onClick={handleDeleteEngagementDoc}
                    >
                      <IconX className="size-4 text-red-500" />
                    </Button>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </CardContent>
      </Card>

        {/* Actions */}
        <div className="flex justify-between">
          <Button type="button" variant="outline" onClick={() => router.push("/candidat")}>
            Retour
          </Button>
          <Button type="submit" disabled={loading}>
            {loading ? (
              <>
                <IconLoader2 className="mr-2 size-4 animate-spin" />
                Enregistrement...
              </>
            ) : (
              "Enregistrer et continuer"
            )}
          </Button>
        </div>
      </form>

      <Dialog open={!!previewDocument} onOpenChange={(open) => !open && setPreviewDocument(null)}>
        <DialogContent className="h-[85vh] max-w-5xl overflow-hidden p-0">
          <div className="border-b p-4">
            <DialogTitle className="text-base">{previewDocument?.original_name || "Aperçu du document"}</DialogTitle>
          </div>
          {previewDocument && (
            <iframe
              src={documentsApi.getPreviewUrl(previewDocument.id)}
              title={previewDocument.original_name}
              className="h-[calc(85vh-64px)] w-full"
            />
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}
