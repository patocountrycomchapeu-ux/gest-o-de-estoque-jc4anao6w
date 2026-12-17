import { useState } from 'react'
import { useNavigate, Navigate } from 'react-router-dom'
import { useAuth } from '@/hooks/use-auth'
import { useToast } from '@/hooks/use-toast'
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
  CardFooter,
} from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Package, ShieldAlert, Mail, CheckCircle2, ArrowLeft } from 'lucide-react'
import { Skeleton } from '@/components/ui/skeleton'

const CONFIRMATION_MESSAGE =
  'Se o e-mail estiver cadastrado, você receberá as instruções de redefinição.'

export default function ForgotPassword() {
  const { resetPassword, user } = useAuth()
  const navigate = useNavigate()
  const { toast } = useToast()
  const [email, setEmail] = useState('')
  const [error, setError] = useState('')
  const [sent, setSent] = useState(false)
  const [loading, setLoading] = useState(false)

  if (user) return <Navigate to="/" replace />

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')

    if (!email || !/^\S+@\S+\.\S+$/.test(email)) {
      setError('Por favor, informe um email válido.')
      return
    }

    setLoading(true)
    const { error: err } = await resetPassword(email)
    setLoading(false)

    if (err) {
      const description =
        err.message || 'Não foi possível enviar a solicitação. Tente novamente em instantes.'
      setError(description)
      toast({
        title: 'Falha na recuperação de senha',
        description,
        variant: 'destructive',
      })
      return
    }

    setSent(true)
    toast({ title: 'Solicitação enviada', description: CONFIRMATION_MESSAGE })
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-muted/40 p-4">
      <Card className="w-full max-w-sm shadow-elevation border-primary/10 animate-slide-up">
        <CardHeader className="space-y-3 text-center pb-6">
          <div className="mx-auto bg-primary/10 w-16 h-16 flex items-center justify-center rounded-full mb-2">
            <Package className="h-8 w-8 text-primary" />
          </div>
          <CardTitle className="text-2xl font-bold tracking-tight">Estoque.Pro</CardTitle>
          <CardDescription>
            {sent ? 'Confira sua caixa de entrada.' : 'Recupere o acesso à sua conta.'}
          </CardDescription>
        </CardHeader>
        {sent ? (
          <>
            <CardContent className="space-y-4">
              <div className="bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 text-sm p-3 rounded-md flex items-start gap-2 font-medium">
                <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0" /> {CONFIRMATION_MESSAGE}
              </div>
            </CardContent>
            <CardFooter>
              <Button
                type="button"
                variant="ghost"
                className="w-full text-sm"
                onClick={() => navigate('/login')}
              >
                <ArrowLeft className="w-4 h-4 mr-2" /> Voltar para o Login
              </Button>
            </CardFooter>
          </>
        ) : (
          <form onSubmit={handleSubmit}>
            <CardContent className="space-y-4">
              {error && (
                <div className="bg-destructive/15 text-destructive text-sm p-3 rounded-md flex items-center gap-2 font-medium">
                  <ShieldAlert className="w-4 h-4 shrink-0" />
                  <span>{error}</span>
                </div>
              )}
              <div className="space-y-2">
                <Label htmlFor="email">Email</Label>
                <div className="relative">
                  <Mail className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                  <Input
                    id="email"
                    type="email"
                    placeholder="seu@email.com"
                    autoComplete="email"
                    className="pl-9"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                  />
                </div>
              </div>
            </CardContent>
            <CardFooter className="pt-2 flex flex-col gap-2">
              <Button type="submit" className="w-full font-medium h-11" disabled={loading}>
                {loading ? (
                  <Skeleton className="h-5 w-24 bg-primary-foreground/20" />
                ) : (
                  'Enviar Instruções'
                )}
              </Button>
              <Button
                type="button"
                variant="ghost"
                className="w-full text-sm"
                onClick={() => navigate('/login')}
              >
                <ArrowLeft className="w-4 h-4 mr-2" /> Voltar para o Login
              </Button>
            </CardFooter>
          </form>
        )}
      </Card>
    </div>
  )
}
