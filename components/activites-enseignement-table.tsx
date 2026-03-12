"use client"

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { File, Loader2, UploadCloud, X } from "lucide-react"

interface UploadedDoc {
  id: number
  original_name: string
}

export interface Activity {
  id: string | number
  subcategory: string
  count: number
  documents: UploadedDoc[]
  isUploading?: boolean
}

interface ActivitesEnseignementTableProps {
  activities: Activity[]
  onCountChange: (activityId: string | number, count: number) => void
  onFileUpload: (activityId: string | number, file: File) => void
  onFileDelete: (activityId: string | number, documentId: number) => void
}

export function ActivitesEnseignementTable({
  activities,
  onCountChange,
  onFileUpload,
  onFileDelete,
}: ActivitesEnseignementTableProps) {
  const handleFileSelect = (
    activityId: string | number,
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0]
    if (file) {
      onFileUpload(activityId, file)
    }
    e.target.value = "" // Réinitialise l'input pour permettre de re-téléverser le même fichier
  }

  return (
    <div className="rounded-lg border">
      <Table className="table-fixed">
        <TableHeader>
          <TableRow>
            <TableHead className="w-[40%]">Activité</TableHead>
            <TableHead className="w-[25%] pl-6">Nombre / Volume horaire</TableHead>
            <TableHead className="w-[35%]">Justificatif (PDF)</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {activities.map(activity => (
            <TableRow key={activity.id} className="align-top">
              <TableCell className="py-3 pr-4">
                <p className="font-medium break-words">{activity.subcategory}</p>
              </TableCell>
              <TableCell className="py-3 pl-6">
                <Input
                  type="number"
                  min="0"
                  value={activity.count}
                  onChange={e => onCountChange(activity.id, parseInt(e.target.value, 10) || 0)}
                  className="h-9 w-28"
                  aria-label={`Nombre pour ${activity.subcategory}`}
                />
              </TableCell>
              <TableCell className="py-3">
                <div className="flex flex-col gap-2">
                  <input
                    type="file"
                    id={`upload-${activity.id}`}
                    className="hidden"
                    accept=".pdf"
                    onChange={e => handleFileSelect(activity.id, e)}
                    disabled={activity.isUploading}
                  />
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => document.getElementById(`upload-${activity.id}`)?.click()}
                    disabled={activity.isUploading}
                    className="w-full max-w-[200px]"
                  >
                    {activity.isUploading ? (
                      <Loader2 className="mr-2 size-4 animate-spin" />
                    ) : (
                      <UploadCloud className="mr-2 size-4" />
                    )}
                    {activity.documents.length > 0 ? "Remplacer" : "Téléverser"}
                  </Button>

                  {activity.documents.map(doc => (
                    <div
                      key={doc.id}
                      className="flex items-center justify-between text-sm p-2 bg-muted/50 rounded-md max-w-[200px]"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <File className="size-4 shrink-0 text-muted-foreground" />
                        <span className="truncate" title={doc.original_name}>
                          {doc.original_name}
                        </span>
                      </div>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="size-7 shrink-0"
                        onClick={() => onFileDelete(activity.id, doc.id)}
                      >
                        <X className="size-4 text-red-500" />
                      </Button>
                    </div>
                  ))}
                </div>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  )
}

export default ActivitesEnseignementTable
