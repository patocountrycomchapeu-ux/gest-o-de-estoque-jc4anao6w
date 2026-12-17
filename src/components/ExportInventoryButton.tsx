import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Download, Loader2 } from 'lucide-react'
import { useAppStore } from '@/store/AppStore'
import { useToast } from '@/hooks/use-toast'
import { buildInventoryReportCsv, downloadInventoryReport } from '@/lib/inventoryReport'

export function ExportInventoryButton() {
  const { inventory, nodes, teams } = useAppStore()
  const { toast } = useToast()
  const [loading, setLoading] = useState(false)

  const handleExport = () => {
    setLoading(true)
    try {
      const { csv, rowCount } = buildInventoryReportCsv(inventory, nodes, teams)
      downloadInventoryReport(csv)
      toast({
        title: 'Relatório exportado',
        description: `${rowCount} linha(s) de itens ativos exportadas.`,
      })
    } catch (error) {
      console.error('Falha ao exportar relatório de estoque', error)
      toast({
        title: 'Erro ao exportar',
        description: 'Não foi possível gerar o relatório de estoque. Tente novamente.',
        variant: 'destructive',
      })
    } finally {
      setLoading(false)
    }
  }

  return (
    <Button onClick={handleExport} disabled={loading} aria-busy={loading}>
      {loading ? (
        <Loader2 className="w-4 h-4 mr-2 animate-spin" aria-hidden="true" />
      ) : (
        <Download className="w-4 h-4 mr-2" aria-hidden="true" />
      )}
      {loading ? 'Gerando relatório...' : 'Exportar relatório'}
    </Button>
  )
}
