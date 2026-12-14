{{- define "backlog.fullname" -}}
{{- if contains .Chart.Name .Release.Name -}}
{{- .Release.Name | trunc 63 | trimSuffix "-" -}}
{{- else -}}
{{- printf "%s-%s" .Release.Name .Chart.Name | trunc 63 | trimSuffix "-" -}}
{{- end -}}
{{- end }}

{{- define "backlog.labels" -}}
app.kubernetes.io/name: {{ .Chart.Name }}
app.kubernetes.io/instance: {{ .Release.Name }}
app.kubernetes.io/managed-by: {{ .Release.Service }}
{{- end }}

{{- define "backlog.dbSecretName" -}}
{{- default (printf "%s-db" (include "backlog.fullname" .)) .Values.db.existingSecret -}}
{{- end }}

{{- define "backlog.corsOrigins" -}}
{{- if .Values.api.corsOrigins -}}
{{- .Values.api.corsOrigins -}}
{{- else if and .Values.gateway.enabled .Values.gateway.hostname -}}
{{- printf "%s://%s" .Values.gateway.scheme .Values.gateway.hostname -}}
{{- else -}}
http://localhost:8080
{{- end -}}
{{- end }}

{{- define "backlog.apiPath" -}}
{{- $raw := .Values.gateway.apiPathPrefix -}}
{{- if $raw -}}
  {{- if eq $raw "/" -}}
    {{- "/" -}}
  {{- else -}}
    {{- trimSuffix "/" $raw -}}
  {{- end -}}
{{- else if .Values.gateway.apiHostname -}}
  {{- "/" -}}
{{- else -}}
  {{- "/api" -}}
{{- end -}}
{{- end }}
