"use client"

import React, { useCallback, useEffect, useMemo, useState } from "react"
import { useRouter } from "next/navigation"
import {
  Plus,
  Trash2,
  Pencil,
  Save,
  Eye,
  Download,
  Signature,
  Eraser,
  FileText,
} from "lucide-react"
import { IconCheck, IconLoader2 } from "@tabler/icons-react"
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Progress } from "@/components/ui/progress"
import { toast } from "sonner"
import { pfesApi, profileApi, documentsApi, ApiRequestError } from "@/lib/api"
import { useLocalDraftArray } from "@/hooks/use-local-draft"

interface Encadrement {
  id: string
  type_encadrement: EncadrementType
  annee_universitaire: string
  niveau: string
  intitule: string
  etablissement: string
  volume_horaire: number
}

type EncadrementType =
  | "PFE Projets de Fin d'Etudes"
  | "MP Mini Projet"
  | "PFS Projet de Fin de Semestre"
  | "SIO Stage d'Initiation (ou Ouvrier)"
  | "STA Stage Technique ou d'Application"
  | "PFA Projet de Fin d'Année"

interface LocalGeneratedPdf {
  blob: Blob
  url: string
  fileName: string
}

interface UploadedDoc {
  id: number
  original_name: string
  size: number
}

const PFE_JUSTIFICATIFS_DRAFT_KEY = "candidature_draft_pfe_justificatifs"

const TYPE_OPTIONS: EncadrementType[] = [
 | "PFE Projets de Fin d'Etudes"
  | "MP Mini Projet"
  | "PFS Projet de Fin de Semestre"
  | "SIO Stage d'Initiation (ou Ouvrier)"
  | "STA Stage Technique ou d'Application"
  | "PFA Projet de Fin d'Année"
]

const NIVEAUX = ["DUT", "L1/L2/L3", "CP", "CI", "Ingénieur", "Autre"]

const ETABLISSEMENTS_UCA = [
  "ENSA Marrakech",
  "ENSA Safi",
  "ENCG Marrakech",
  "ENS Marrakech",
  "FSSM",
  "FSTG",
  "FLSH",
  "FSJES Marrakech",
  "FMP",
  "FPS",
  "EST Kelaa",
  "EST Safi",
  "EST Essaouira",
  "FSJES Kelaa",
]

const ANNEES = Array.from({ length: 7 }, (_, i) => {
  const currentYear = new Date().getFullYear()
  const startYear = currentYear - i
  return `${startYear}/${startYear + 1}`
})

export default function EncadrementsStagesPage() {
  const router = useRouter()
  const [loading, setLoading] = useState(false)
  const [initialLoading, setInitialLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)

  const {
    items: encadrements,
    setItems: setEncadrements,
    clearDraft,
    lastSaved,
    isDraftLoaded,
  } = useLocalDraftArray<Encadrement>("encadrements_stages", [])

  const [form, setForm] = useState<Partial<Encadrement>>({
    type_encadrement: "PFE",
    annee_universitaire: ANNEES[0],
    niveau: "L3",
    intitule: "",
    etablissement: undefined,
  })

  const [candidateIdentity, setCandidateIdentity] = useState({ nom: "", prenom: "" })
  const [generatedPdf, setGeneratedPdf] = useState<LocalGeneratedPdf | null>(null)
  const [pdfGenerating, setPdfGenerating] = useState(false)
  const [signatureError, setSignatureError] = useState<string | null>(null)
  const [uploadedSignedDocument, setUploadedSignedDocument] = useState<UploadedDoc | null>(null)
  const [uploadingSignedDocument, setUploadingSignedDocument] = useState(false)
  const [uploadProgress, setUploadProgress] = useState(0)
  const [dragOverSigned, setDragOverSigned] = useState(false)
  const [pfeDocuments, setPfeDocuments] = useState<UploadedDoc[]>([])
  const [justificatifDocIdMap, setJustificatifDocIdMap] = useState<Record<string, number>>({})
  const [justificatifsByEncadrement, setJustificatifsByEncadrement] = useState<Record<string, UploadedDoc | null>>({})
  const [uploadingByEncadrement, setUploadingByEncadrement] = useState<Record<string, boolean>>({})
  const [uploadProgressByEncadrement, setUploadProgressByEncadrement] = useState<Record<string, number>>({})
  const MAX_FILE_SIZE = 10 * 1024 * 1024

  const signatureCanvasRef = React.useRef<HTMLCanvasElement | null>(null)
  const [isDrawingSignature, setIsDrawingSignature] = useState(false)
  const [hasSignature, setHasSignature] = useState(false)

  const formatBytes = (bytes: number): string => {
    if (bytes < 1024) return `${bytes} o`
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} Ko`
    return `${(bytes / (1024 * 1024)).toFixed(1)} Mo`
  }

  useEffect(() => {
    if (!isDraftLoaded) return

    const loadData = async () => {
      try {
        const [pfeResponse, profileResponse, docsResponse] = await Promise.all([
          pfesApi.getAll(),
          profileApi.getProfile(),
          documentsApi.getAll("pfe_pdf"),
        ])

        if (pfeResponse.pfes.length > 0) {
          setEncadrements((prev) => {
            if (prev.length > 0) return prev
            return pfeResponse.pfes.map((p) => ({
              id: String(p.id),
              type_encadrement: "PFE",
              annee_universitaire: p.annee_universitaire,
              niveau: p.niveau,
              intitule: p.intitule,
              etablissement: "",
              volume_horaire: Number(p.volume_horaire || 1),
            }))
          })
        }

        if (profileResponse.profile) {
          setCandidateIdentity({
            nom: profileResponse.profile.nom || "",
            prenom: profileResponse.profile.prenom || "",
          })
        }

        if (docsResponse.documents.length > 0) {
          setPfeDocuments(
            docsResponse.documents.map((doc) => ({
              id: doc.id,
              original_name: doc.original_name,
              size: doc.size,
            }))
          )
          const latest = docsResponse.documents[0]
          setUploadedSignedDocument({
            id: latest.id,
            original_name: latest.original_name,
            size: latest.size,
          })
        }
      } catch {
        // Keep local draft.
      } finally {
        setInitialLoading(false)
      }
    }

    loadData()
  }, [isDraftLoaded, setEncadrements])

  useEffect(() => {
    return () => {
      if (generatedPdf?.url) URL.revokeObjectURL(generatedPdf.url)
    }
  }, [generatedPdf])

  useEffect(() => {
    try {
      const raw = localStorage.getItem(PFE_JUSTIFICATIFS_DRAFT_KEY)
      if (!raw) return
      const parsed = JSON.parse(raw) as { justificatifDocIdMap?: Record<string, number> }
      if (parsed.justificatifDocIdMap) {
        setJustificatifDocIdMap(parsed.justificatifDocIdMap)
      }
    } catch {
      // Ignore corrupted local draft
    }
  }, [])

  useEffect(() => {
    localStorage.setItem(
      PFE_JUSTIFICATIFS_DRAFT_KEY,
      JSON.stringify({
        justificatifDocIdMap,
        savedAt: new Date().toISOString(),
      })
    )
  }, [justificatifDocIdMap])

  useEffect(() => {
    if (pfeDocuments.length === 0 || Object.keys(justificatifDocIdMap).length === 0) return
    setJustificatifsByEncadrement((prev) => {
      const next = { ...prev }
      Object.entries(justificatifDocIdMap).forEach(([encadrementId, docId]) => {
        const doc = pfeDocuments.find((d) => d.id === docId)
        if (doc) next[encadrementId] = doc
      })
      return next
    })
  }, [pfeDocuments, justificatifDocIdMap])

  useEffect(() => {
    const validIds = new Set(encadrements.map((e) => e.id))
    setJustificatifDocIdMap((prev) => {
      const next = Object.fromEntries(Object.entries(prev).filter(([id]) => validIds.has(id)))
      return Object.keys(next).length === Object.keys(prev).length ? prev : next
    })
    setJustificatifsByEncadrement((prev) => {
      const next = Object.fromEntries(Object.entries(prev).filter(([id]) => validIds.has(id)))
      return Object.keys(next).length === Object.keys(prev).length ? prev : next
    })
    setUploadingByEncadrement((prev) => Object.fromEntries(Object.entries(prev).filter(([id]) => validIds.has(id))))
    setUploadProgressByEncadrement((prev) => Object.fromEntries(Object.entries(prev).filter(([id]) => validIds.has(id))))
  }, [encadrements])

  const autoSave = useCallback(async () => {
    if (encadrements.length === 0) return
    setSaving(true)
    try {
      await pfesApi.bulkSave(
        encadrements.map((item) => ({
          annee_universitaire: item.annee_universitaire,
          intitule: `${item.type_encadrement} - ${item.intitule} - ${item.etablissement}`,
          niveau: (item.niveau as "DUT" | "Licence" | "Master" | "Ingénieur" | "Doctorat" | "Autre") || "Autre",
          volume_horaire: 1,
        }))
      )
    } catch {
      // Keep local draft as fallback.
    } finally {
      setSaving(false)
    }
  }, [encadrements])

  useEffect(() => {
    if (initialLoading) return
    const timer = setTimeout(() => {
      if (encadrements.length > 0) autoSave()
    }, 3000)
    return () => clearTimeout(timer)
  }, [autoSave, encadrements, initialLoading])

  const sortedEncadrements = useMemo(() => {
    return encadrements
      .slice()
      .sort((a, b) => String(b.annee_universitaire).localeCompare(String(a.annee_universitaire)))
  }, [encadrements])

  const resetForm = () => {
    setForm({
      type_encadrement: "PFE",
      annee_universitaire: ANNEES[0],
      niveau: "L3",
      intitule: "",
      etablissement: undefined,
    })
    setEditingId(null)
  }

  const validateForm = () => {
    if (!form.type_encadrement || !form.annee_universitaire || !form.niveau || !form.intitule || !form.etablissement) {
      toast.error("Veuillez remplir tous les champs obligatoires")
      return false
    }
    return true
  }

  const handleAddOrUpdate = () => {
    if (!validateForm()) return

    const payload: Encadrement = {
      id: editingId || crypto.randomUUID(),
      type_encadrement: form.type_encadrement as EncadrementType,
      annee_universitaire: form.annee_universitaire || ANNEES[0],
      niveau: form.niveau || "Autre",
      intitule: form.intitule || "",
      etablissement: form.etablissement || "",
      volume_horaire: 1,
    }

    if (editingId) {
      setEncadrements((prev) => prev.map((item) => (item.id === editingId ? payload : item)))
      toast.success("Encadrement mis à jour")
    } else {
      setEncadrements((prev) => [...prev, payload])
      toast.success("Encadrement ajouté")
    }

    resetForm()
  }

  const handleEdit = (id: string) => {
    const item = encadrements.find((entry) => entry.id === id)
    if (!item) return
    setEditingId(id)
    setForm({ ...item })
  }

  const handleDelete = (id: string) => {
    setEncadrements((prev) => prev.filter((entry) => entry.id !== id))
    if (editingId === id) resetForm()
    toast.success("Encadrement supprimé")
  }

  const getSignaturePoint = (event: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = signatureCanvasRef.current
    if (!canvas) return null
    const rect = canvas.getBoundingClientRect()
    return { x: event.clientX - rect.left, y: event.clientY - rect.top }
  }

  const handleSignaturePointerDown = (event: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = signatureCanvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext("2d")
    const point = getSignaturePoint(event)
    if (!ctx || !point) return
    canvas.setPointerCapture(event.pointerId)
    ctx.lineWidth = 2.2
    ctx.lineCap = "round"
    ctx.lineJoin = "round"
    ctx.strokeStyle = "#0f172a"
    ctx.beginPath()
    ctx.moveTo(point.x, point.y)
    setIsDrawingSignature(true)
  }

  const handleSignaturePointerMove = (event: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingSignature) return
    const canvas = signatureCanvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext("2d")
    const point = getSignaturePoint(event)
    if (!ctx || !point) return
    ctx.lineTo(point.x, point.y)
    ctx.stroke()
    setHasSignature(true)
    if (signatureError) setSignatureError(null)
  }

  const handleSignaturePointerUp = (event: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = signatureCanvasRef.current
    if (!canvas) return
    if (canvas.hasPointerCapture(event.pointerId)) {
      canvas.releasePointerCapture(event.pointerId)
    }
    setIsDrawingSignature(false)
  }

  const clearSignature = () => {
    const canvas = signatureCanvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext("2d")
    if (!ctx) return
    ctx.clearRect(0, 0, canvas.width, canvas.height)
    setHasSignature(false)
    setSignatureError(null)
  }

  const handleSignedDocumentUpload = async (file: File) => {
    if (file.type !== "application/pdf") {
      toast.error("Seuls les fichiers PDF sont autorisés")
      return
    }
    if (file.size > MAX_FILE_SIZE) {
      toast.error("Le fichier ne doit pas dépasser 10 Mo")
      return
    }

    setUploadingSignedDocument(true)
    setUploadProgress(0)
    try {
      if (uploadedSignedDocument) {
        await documentsApi.delete(uploadedSignedDocument.id)
      }
      const response = await documentsApi.upload(file, "pfe_pdf", (percent) => {
        setUploadProgress(percent)
      })
      setUploadedSignedDocument({
        id: response.document.id,
        original_name: response.document.original_name,
        size: response.document.size,
      })
      toast.success("Document signé téléversé avec succès")
    } catch (error) {
      if (error instanceof ApiRequestError) toast.error(error.message)
      else toast.error("Erreur lors du téléversement")
    } finally {
      setUploadingSignedDocument(false)
      setUploadProgress(0)
    }
  }

  const handleSignedDocumentDelete = async () => {
    if (!uploadedSignedDocument) return
    try {
      await documentsApi.delete(uploadedSignedDocument.id)
      setUploadedSignedDocument(null)
      toast.success("Document signé supprimé")
    } catch {
      toast.error("Erreur lors de la suppression")
    }
  }

  const handleJustificatifUpload = async (encadrementId: string, file: File) => {
    if (file.type !== "application/pdf") {
      toast.error("Seuls les fichiers PDF sont autorisés")
      return
    }
    if (file.size > MAX_FILE_SIZE) {
      toast.error("Le fichier ne doit pas dépasser 10 Mo")
      return
    }

    setUploadingByEncadrement((prev) => ({ ...prev, [encadrementId]: true }))
    setUploadProgressByEncadrement((prev) => ({ ...prev, [encadrementId]: 0 }))
    try {
      const current = justificatifsByEncadrement[encadrementId]
      if (current) {
        await documentsApi.delete(current.id)
      }
      const response = await documentsApi.upload(file, "pfe_pdf", (percent) => {
        setUploadProgressByEncadrement((prev) => ({ ...prev, [encadrementId]: percent }))
      })
      const uploaded: UploadedDoc = {
        id: response.document.id,
        original_name: response.document.original_name,
        size: response.document.size,
      }
      setJustificatifsByEncadrement((prev) => ({ ...prev, [encadrementId]: uploaded }))
      setJustificatifDocIdMap((prev) => ({ ...prev, [encadrementId]: uploaded.id }))
      toast.success("Justificatif téléversé avec succès")
    } catch (error) {
      if (error instanceof ApiRequestError) toast.error(error.message)
      else toast.error("Erreur lors du téléversement")
    } finally {
      setUploadingByEncadrement((prev) => ({ ...prev, [encadrementId]: false }))
      setUploadProgressByEncadrement((prev) => ({ ...prev, [encadrementId]: 0 }))
    }
  }

  const handleJustificatifDelete = async (encadrementId: string) => {
    const current = justificatifsByEncadrement[encadrementId]
    if (!current) return
    try {
      await documentsApi.delete(current.id)
      setJustificatifsByEncadrement((prev) => ({ ...prev, [encadrementId]: null }))
      setJustificatifDocIdMap((prev) => {
        const next = { ...prev }
        delete next[encadrementId]
        return next
      })
      toast.success("Justificatif supprimé")
    } catch {
      toast.error("Erreur lors de la suppression")
    }
  }

  const generatePdf = async () => {
    if (encadrements.length === 0) {
      toast.error("Veuillez ajouter au moins un encadrement avant de générer le document.")
      return
    }
    if (!hasSignature || !signatureCanvasRef.current) {
      setSignatureError("Veuillez signer avant de générer le document.")
      return
    }

    setPdfGenerating(true)
    try {
      const { jsPDF } = await import("jspdf")
      const QRCode = (await import("qrcode")).default
      const CryptoJS = (await import("crypto-js")).default
      const doc = new jsPDF({ unit: "pt", format: "a4" })

      const now = new Date()
      const documentId = crypto.randomUUID()
      const signatureData = signatureCanvasRef.current.toDataURL("image/png")
      const pageW = doc.internal.pageSize.getWidth()
      const pageH = doc.internal.pageSize.getHeight()
      const marginX = 44
      const tzOffset = -now.getTimezoneOffset()
      const tzSign = tzOffset >= 0 ? "+" : "-"
      const tzHours = Math.floor(Math.abs(tzOffset) / 60)
      const tzMinutes = Math.abs(tzOffset) % 60
      const timezone = tzMinutes === 0 ? `GMT${tzSign}${tzHours}` : `GMT${tzSign}${String(tzHours).padStart(2, "0")}:${String(tzMinutes).padStart(2, "0")}`

      let y = 52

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
          const w = 60
          const h = 60
          doc.addImage(dataUrl, format, (pageW - w) / 2, y, w, h)
          y += 74
          break
        }
      } catch {
        // ignore logo error
      }

      doc.setFont("helvetica", "bold")
      doc.setFontSize(12)
      doc.text("Université Cadi Ayyad", pageW / 2, y, { align: "center" })
      y += 26

      doc.setFontSize(14)
      doc.text("Récapitulatif des encadrements des PFE et stages", pageW / 2, y, { align: "center" })
      y += 22

      doc.setFont("helvetica", "normal")
      doc.setFontSize(10)
      doc.text(`Candidat: ${(candidateIdentity.nom || "").trim()} ${(candidateIdentity.prenom || "").trim()}`.trim(), marginX, y)
      y += 18

      const ensureSpace = (currentY: number, needed: number) => {
        if (currentY + needed <= pageH - 55) return currentY
        doc.addPage()
        return 54
      }

      const tableX = marginX
      const colWidths = [62, 82, 62, 165, 136]
      const headers = ["Type", "Année", "Niveau", "Intitulé", "Établissement"]
      const drawTableHeader = (tableY: number) => {
        doc.setDrawColor(210, 210, 210)
        doc.setFillColor(248, 250, 252)
        doc.rect(tableX, tableY, colWidths.reduce((sum, width) => sum + width, 0), 20, "FD")
        doc.setFont("helvetica", "bold")
        doc.setFontSize(9)
        let x = tableX
        headers.forEach((header, index) => {
          doc.text(header, x + 4, tableY + 13)
          x += colWidths[index]
          if (index < headers.length - 1) {
            doc.line(x, tableY, x, tableY + 20)
          }
        })
        return tableY + 20
      }

      y = ensureSpace(y, 44)
      y = drawTableHeader(y)
      doc.setFont("helvetica", "normal")
      doc.setFontSize(9)

      sortedEncadrements.forEach((item) => {
        const values = [
          item.type_encadrement,
          item.annee_universitaire,
          item.niveau,
          item.intitule,
          item.etablissement,
        ]
        const wrappedCells = values.map((value, index) =>
          doc.splitTextToSize(String(value || ""), colWidths[index] - 8)
        )
        const maxLines = Math.max(...wrappedCells.map((lines) => lines.length), 1)
        const rowHeight = Math.max(20, maxLines * 11 + 6)

        if (y + rowHeight > pageH - 165) {
          doc.addPage()
          y = 54
          y = drawTableHeader(y)
          doc.setFont("helvetica", "normal")
          doc.setFontSize(9)
        }

        doc.rect(tableX, y, colWidths.reduce((sum, width) => sum + width, 0), rowHeight)
        let x = tableX
        wrappedCells.forEach((lines, index) => {
          doc.text(lines, x + 4, y + 12)
          x += colWidths[index]
          if (index < wrappedCells.length - 1) {
            doc.line(x, y, x, y + rowHeight)
          }
        })
        y += rowHeight
      })
      y += 12

      y = ensureSpace(y, 120)
      doc.setFont("helvetica", "normal")
      doc.setFontSize(9)
      doc.text("Signature du candidat", marginX, y)
      doc.text("Signature du Chef de Département", marginX + 185, y)
      doc.text("Signature du Chef d\u0027établissement", marginX + 380, y)
      y += 8
      doc.addImage(signatureData, "PNG", marginX, y, 140, 48)
      doc.line(marginX, y + 52, marginX + 160, y + 52)
      doc.line(marginX + 185, y + 52, marginX + 345, y + 52)
      doc.line(marginX + 380, y + 52, marginX + 540, y + 52)

      const hashPayload = JSON.stringify({
        document_id: documentId,
        candidate: `${candidateIdentity.nom} ${candidateIdentity.prenom}`.trim(),
        timestamp: now.toISOString(),
        entries: sortedEncadrements.map((item) => ({
          type: item.type_encadrement,
          year: item.annee_universitaire,
          level: item.niveau,
          title: item.intitule,
          etablissement: item.etablissement,
        })),
      })
      const hash = CryptoJS.SHA256(hashPayload).toString(CryptoJS.enc.Hex).toUpperCase()

      const verifyUrl = `/verify/${documentId}`
      const qrPayload = JSON.stringify({
        document_id: documentId,
        verify_url: verifyUrl,
        candidate: `${candidateIdentity.nom} ${candidateIdentity.prenom}`.trim(),
        timestamp: now.toISOString(),
        hash,
      })
      const qrDataUrl = await QRCode.toDataURL(qrPayload, { width: 96, margin: 1, errorCorrectionLevel: "M" })
      const qrSize = 76
      const qrX = pageW - marginX - qrSize
      const qrY = pageH - 120
      doc.addImage(qrDataUrl, "PNG", qrX, qrY, qrSize, qrSize)
      doc.setFontSize(8)
      doc.text("Vérification", qrX + 8, qrY + qrSize + 10)

      doc.setFont("helvetica", "bold")
      doc.setFontSize(9)
      doc.text("Horodatage officiel", marginX, pageH - 96)
      doc.setFont("helvetica", "normal")
      doc.text(`Date : ${now.toLocaleDateString("fr-FR")}`, marginX, pageH - 82)
      doc.text(`Heure : ${now.toLocaleTimeString("fr-FR", { hour12: false })}`, marginX, pageH - 70)
      doc.text(`Fuseau horaire : ${timezone}`, marginX, pageH - 58)

      doc.setDrawColor(220, 220, 220)
      doc.line(marginX, pageH - 46, pageW - marginX, pageH - 46)
      const hashLine = `Hash de vérification : ${hash}`
      const hashLines = doc.splitTextToSize(hashLine, pageW - marginX * 2)
      doc.setFontSize(8)
      doc.text(hashLines, marginX, pageH - 34)

      const blob = doc.output("blob")
      const url = URL.createObjectURL(blob)
      if (generatedPdf?.url) URL.revokeObjectURL(generatedPdf.url)
      setGeneratedPdf({
        blob,
        url,
        fileName: "recapitulatif-encadrements-pfe-stages.pdf",
      })
      toast.success("Document généré avec succès.")
    } catch {
      toast.error("Impossible de générer le document")
    } finally {
      setPdfGenerating(false)
    }
  }

  const handleSubmit = async () => {
    if (encadrements.length === 0) {
      toast.error("Veuillez ajouter au moins un encadrement")
      return
    }
    const missingJustificatif = encadrements.find((e) => !justificatifsByEncadrement[e.id])
    if (missingJustificatif) {
      toast.error("Veuillez téléverser un justificatif pour chaque encadrement déclaré")
      return
    }

    setLoading(true)
    try {
      await pfesApi.bulkSave(
        encadrements.map((item) => ({
          annee_universitaire: item.annee_universitaire,
          intitule: `${item.type_encadrement} - ${item.intitule} - ${item.etablissement}`,
          niveau: (item.niveau as "DUT" | "Licence" | "Master" | "Ingénieur" | "Doctorat" | "Autre") || "Autre",
          volume_horaire: 1,
        }))
      )
      clearDraft()
      toast.success("Encadrements enregistrés")
      router.push("/candidat/candidature/activites-enseignement")
    } catch (error) {
      if (error instanceof ApiRequestError) {
        toast.error(error.message)
      } else {
        toast.error("Erreur lors de l'enregistrement")
      }
    } finally {
      setLoading(false)
    }
  }

  if (initialLoading) {
    return (
      <div className="flex min-h-[400px] items-center justify-center">
        <IconLoader2 className="size-8 animate-spin" />
      </div>
    )
  }

  const orderedEncadrements = encadrements
    .slice()
    .sort((a, b) => {
      const byYear = String(b.annee_universitaire).localeCompare(String(a.annee_universitaire))
      if (byYear !== 0) return byYear
      const byEtab = a.etablissement.localeCompare(b.etablissement)
      if (byEtab !== 0) return byEtab
      return a.intitule.localeCompare(b.intitule)
    })

  return (
    <div className="space-y-6 p-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">ÉTAPE 3 : Encadrement des stages</h1>
          <p className="mt-1 text-muted-foreground">
            Déclarez vos encadrements de stages et projets étudiants.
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

      <Card>
        <CardHeader>
          <CardTitle>Ajouter un encadrement</CardTitle>
          <CardDescription>Ajoutez un encadrement puis retrouvez-le dans le tableau dynamique.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 md:grid-cols-4">
            <div className="space-y-2">
              <Label>Type d&apos;encadrement</Label>
              <Select value={form.type_encadrement} onValueChange={(v) => setForm((prev) => ({ ...prev, type_encadrement: v as EncadrementType }))}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {TYPE_OPTIONS.map((type) => (
                    <SelectItem key={type} value={type}>{type}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Année Universitaire</Label>
              <Select value={form.annee_universitaire} onValueChange={(v) => setForm((prev) => ({ ...prev, annee_universitaire: v }))}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {ANNEES.map((year) => (
                    <SelectItem key={year} value={year}>{year}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Niveau</Label>
              <Select value={form.niveau} onValueChange={(v) => setForm((prev) => ({ ...prev, niveau: v }))}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {NIVEAUX.map((niveau) => (
                    <SelectItem key={niveau} value={niveau}>{niveau}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Établissement</Label>
              <Select value={form.etablissement} onValueChange={(v) => setForm((prev) => ({ ...prev, etablissement: v }))}>
                <SelectTrigger>
                  <SelectValue placeholder="Choisir votre établissement" />
                </SelectTrigger>
                <SelectContent>
                  {ETABLISSEMENTS_UCA.map((etab) => (
                    <SelectItem key={etab} value={etab}>{etab}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2 md:col-span-4">
              <Label>Intitulé</Label>
              <Input
                placeholder="Intitulé"
                value={form.intitule || ""}
                onChange={(e) => setForm((prev) => ({ ...prev, intitule: e.target.value }))}
              />
            </div>
          </div>

          <div className="flex justify-end">
            <Button onClick={handleAddOrUpdate}>
              {editingId ? (
                <>
                  <Save className="mr-2 size-4" />
                  Mettre à jour
                </>
              ) : (
                <>
                  <Plus className="mr-2 size-4" />
                  Ajouter
                </>
              )}
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Encadrements déclarés</CardTitle>
          <CardDescription>Total : {encadrements.length}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {sortedEncadrements.length === 0 ? (
            <p className="text-sm text-muted-foreground">Aucun encadrement déclaré pour le moment.</p>
          ) : (
            <div className="space-y-4">
            

              <div className="rounded-lg border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Type</TableHead>
                      <TableHead>Année universitaire</TableHead>
                      <TableHead>Niveau</TableHead>
                      <TableHead>Intitulé</TableHead>
                      <TableHead>Établissement</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {sortedEncadrements.map((entry) => (
                      <TableRow key={entry.id}>
                        <TableCell>{entry.type_encadrement}</TableCell>
                        <TableCell>{entry.annee_universitaire}</TableCell>
                        <TableCell>{entry.niveau}</TableCell>
                        <TableCell>{entry.intitule}</TableCell>
                        <TableCell>{entry.etablissement}</TableCell>
                        <TableCell className="text-right">
                          <div className="flex justify-end gap-1">
                            <Button type="button" variant="ghost" size="icon" onClick={() => handleEdit(entry.id)}>
                              <Pencil className="size-4" />
                            </Button>
                            <Button type="button" variant="ghost" size="icon" onClick={() => handleDelete(entry.id)}>
                              <Trash2 className="size-4 text-red-500" />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </div>
          )}

          <div className="rounded-lg border bg-muted/30 p-3">
            <p className="text-sm font-medium">Encadrements déclarés : {encadrements.length}</p>
            <Progress value={Math.min(100, encadrements.length * 10)} className="mt-2 h-2" />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Justificatifs (attestations) par encadrement</CardTitle>
          <CardDescription>
            Pour chaque intitulé, téléversez la page de garde cachetée correspondante (PDF, max 10 Mo).
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {orderedEncadrements.length === 0 ? (
            <p className="text-sm text-muted-foreground">Ajoutez d&apos;abord des encadrements pour attacher les justificatifs.</p>
          ) : (
            <ol className="space-y-3">
              {orderedEncadrements.map((item, index) => {
                const rowDoc = justificatifsByEncadrement[item.id]
                const isUploading = Boolean(uploadingByEncadrement[item.id])
                const progress = uploadProgressByEncadrement[item.id] || 0
                const inputId = `pfe-justificatif-${item.id}`
                return (
                  <li key={item.id} className="rounded-lg border p-3">
                    <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
                      <div className="space-y-1">
                        <p className="text-sm font-medium">
                          {index + 1}. {item.annee_universitaire} - {item.intitule}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {item.type_encadrement} / {item.niveau} / {item.etablissement}
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <input
                          id={inputId}
                          type="file"
                          accept=".pdf"
                          className="hidden"
                          onChange={(e) => {
                            const file = e.target.files?.[0]
                            if (file) handleJustificatifUpload(item.id, file)
                            e.target.value = ""
                          }}
                        />
                        <Button
                          type="button"
                          variant={rowDoc ? "outline" : "default"}
                          onClick={() => document.getElementById(inputId)?.click()}
                          disabled={isUploading}
                        >
                          <FileText className="mr-2 size-4" />
                          {rowDoc ? "Remplacer le justificatif" : "Téléverser le justificatif"}
                        </Button>
                      </div>
                    </div>

                    {isUploading && (
                      <div className="mt-3 space-y-2">
                        <Progress value={progress} className="h-2" />
                        <p className="text-xs text-muted-foreground">Téléversement… {progress}%</p>
                      </div>
                    )}

                    {rowDoc && (
                      <div className="mt-3 flex items-center gap-3 rounded-lg border bg-background/80 p-3">
                        <FileText className="size-5 text-primary" />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-medium">{rowDoc.original_name}</p>
                          <p className="text-xs text-muted-foreground">{formatBytes(rowDoc.size)}</p>
                        </div>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          onClick={() => window.open(documentsApi.getPreviewUrl(rowDoc.id), "_blank", "noopener,noreferrer")}
                        >
                          <Eye className="size-4" />
                        </Button>
                        <Button type="button" variant="ghost" size="icon" onClick={() => handleJustificatifDelete(item.id)}>
                          <Trash2 className="size-4 text-red-500" />
                        </Button>
                      </div>
                    )}
                  </li>
                )
              })}
            </ol>
          )}

          {orderedEncadrements.length > 0 && (
            <div className="rounded-lg border bg-muted/30 p-3">
              <p className="text-sm font-medium">
                Justificatifs complétés : {orderedEncadrements.filter((item) => justificatifsByEncadrement[item.id]).length} / {orderedEncadrements.length}
              </p>
              <div className="mt-2">
                <Progress
                  value={
                    orderedEncadrements.length === 0
                      ? 0
                      : (orderedEncadrements.filter((item) => justificatifsByEncadrement[item.id]).length / orderedEncadrements.length) * 100
                  }
                  className="h-2"
                />
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <FileText className="size-5" />
            Génération du document PDF
          </CardTitle>
          <CardDescription>
            Signez avec la souris ou tactile, puis générez le récapitulatif officiel.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="text-base flex items-center gap-2">
                  <Signature className="size-4" />
                  Signature du candidat
                </CardTitle>
                <CardDescription>Signature électronique (souris ou tactile)</CardDescription>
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
                    <Eraser className="mr-2 size-4" />
                    Effacer la signature
                  </Button>
                </div>
                {signatureError && <p className="text-xs font-medium text-red-600">{signatureError}</p>}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base">Téléversement du document signé</CardTitle>
                <CardDescription>
                  Après signature du chef de département et du chef de l&apos;établissement (PDF, 10 Mo max).
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                <input
                  id="pfe-signed-upload"
                  type="file"
                  accept=".pdf"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0]
                    if (file) handleSignedDocumentUpload(file)
                    e.target.value = ""
                  }}
                />
                <div
                  onDrop={(e) => {
                    e.preventDefault()
                    setDragOverSigned(false)
                    const file = e.dataTransfer.files?.[0]
                    if (file) handleSignedDocumentUpload(file)
                  }}
                  onDragOver={(e) => {
                    e.preventDefault()
                    setDragOverSigned(true)
                  }}
                  onDragLeave={(e) => {
                    e.preventDefault()
                    setDragOverSigned(false)
                  }}
                  onClick={() => {
                    if (!uploadingSignedDocument) document.getElementById("pfe-signed-upload")?.click()
                  }}
                  className={`rounded-xl border-2 border-dashed p-6 text-center transition ${
                    dragOverSigned ? "border-primary bg-primary/5" : "border-muted-foreground/25 hover:border-primary/50"
                  } ${uploadingSignedDocument ? "pointer-events-none opacity-70" : "cursor-pointer"}`}
                >
                  {uploadingSignedDocument ? (
                    <div className="mx-auto max-w-xs space-y-3">
                      <IconLoader2 className="mx-auto size-8 animate-spin text-primary" />
                      <Progress value={uploadProgress} className="h-2" />
                      <p className="text-sm text-muted-foreground">Téléversement... {uploadProgress}%</p>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      <FileText className="mx-auto size-8 text-primary" />
                      <p className="font-medium">Glissez-déposez le PDF signé ici</p>
                      <p className="text-sm text-muted-foreground">ou cliquez pour sélectionner un fichier</p>
                    </div>
                  )}
                </div>

                {uploadedSignedDocument && (
                  <div className="flex items-center gap-3 rounded-lg border p-3">
                    <FileText className="size-5 text-primary" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{uploadedSignedDocument.original_name}</p>
                      <p className="text-xs text-muted-foreground">{formatBytes(uploadedSignedDocument.size)}</p>
                    </div>
                    <Button type="button" variant="ghost" size="icon" onClick={handleSignedDocumentDelete}>
                      <Trash2 className="size-4 text-red-500" />
                    </Button>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          <Button type="button" onClick={generatePdf} disabled={pdfGenerating}>
            {pdfGenerating ? (
              <>
                <IconLoader2 className="mr-2 size-4 animate-spin" />
                Génération...
              </>
            ) : (
              <>
                <Download className="mr-2 size-4" />
                Générer le document PDF
              </>
            )}
          </Button>

          {generatedPdf && (
            <div className="flex items-center gap-3 rounded-lg border p-3">
              <FileText className="size-5 text-primary" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">{generatedPdf.fileName}</p>
                <p className="text-xs text-muted-foreground">Document généré avec succès.</p>
              </div>
              <Button type="button" variant="ghost" size="icon" onClick={() => window.open(generatedPdf.url, "_blank", "noopener,noreferrer")}>
                <Eye className="size-4" />
              </Button>
              <Button type="button" variant="ghost" size="icon" asChild>
                <a href={generatedPdf.url} download={generatedPdf.fileName}>
                  <Download className="size-4" />
                </a>
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={() => {
                  if (generatedPdf.url) URL.revokeObjectURL(generatedPdf.url)
                  setGeneratedPdf(null)
                }}
              >
                <Trash2 className="size-4 text-red-500" />
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      <div className="flex justify-between">
        <Button variant="outline" onClick={() => router.push("/candidat/candidature/enseignements")}>Retour</Button>
        <Button onClick={handleSubmit} disabled={loading}>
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
    </div>
  )
}
