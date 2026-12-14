{{/*
Expand the name of the chart.
*/}}
{{- define "backlog.name" -}}
{{- default .Chart.Name .Values.nameOverride | trunc 63 | trimSuffix "-" }}
{{- end }}

{{/*
Create a default fully qualified app name.
*/}}
{{- define "backlog.fullname" -}}
{{- if .Values.fullnameOverride }}
{{- .Values.fullnameOverride | trunc 63 | trimSuffix "-" }}
{{- else }}
{{- $name := default .Chart.Name .Values.nameOverride }}
{{- if contains $name .Release.Name }}
{{- .Release.Name | trunc 63 | trimSuffix "-" }}
{{- else }}
{{- printf "%s-%s" .Release.Name $name | trunc 63 | trimSuffix "-" }}
{{- end }}
{{- end }}
{{- end }}

{{/*
Create chart name and version as used by the chart label.
*/}}
{{- define "backlog.chart" -}}
{{- printf "%s-%s" .Chart.Name .Chart.Version | replace "+" "_" | trunc 63 | trimSuffix "-" }}
{{- end }}

{{/*
Common labels.
*/}}
{{- define "backlog.labels" -}}
helm.sh/chart: {{ include "backlog.chart" . }}
{{ include "backlog.selectorLabels" . }}
{{- if .Chart.AppVersion }}
app.kubernetes.io/version: {{ .Chart.AppVersion | quote }}
{{- end }}
app.kubernetes.io/managed-by: {{ .Release.Service }}
{{- end }}

{{/*
Common selector labels.
*/}}
{{- define "backlog.selectorLabels" -}}
app.kubernetes.io/name: {{ include "backlog.name" . }}
app.kubernetes.io/instance: {{ .Release.Name }}
{{- end }}

{{/*
Component labels and selector labels.
*/}}
{{- define "backlog.componentLabels" -}}
{{ include "backlog.labels" .root }}
app.kubernetes.io/component: {{ .component }}
{{- end }}

{{- define "backlog.componentSelectorLabels" -}}
{{ include "backlog.selectorLabels" .root }}
app.kubernetes.io/component: {{ .component }}
{{- end }}

{{/*
ServiceAccount name.
*/}}
{{- define "backlog.serviceAccountName" -}}
{{- if .Values.serviceAccount.create }}
{{- default (include "backlog.fullname" .) .Values.serviceAccount.name }}
{{- else }}
{{- default "default" .Values.serviceAccount.name }}
{{- end }}
{{- end }}

{{/*
Container image references.
*/}}
{{- define "backlog.api.image" -}}
{{- $tag := default .Chart.AppVersion .Values.api.image.tag -}}
{{- printf "%s:%s" .Values.api.image.repository $tag -}}
{{- end }}

{{- define "backlog.web.image" -}}
{{- $tag := default .Chart.AppVersion .Values.web.image.tag -}}
{{- printf "%s:%s" .Values.web.image.repository $tag -}}
{{- end }}

{{- define "backlog.postgresql.image" -}}
{{- printf "%s:%s" .Values.postgresql.image.repository .Values.postgresql.image.tag -}}
{{- end }}

{{/*
Database connection helpers (built-in PostgreSQL vs externalDatabase).
*/}}
{{- define "backlog.db.host" -}}
{{- if .Values.postgresql.enabled -}}
{{- printf "%s-postgresql" (include "backlog.fullname" .) -}}
{{- else -}}
{{- required "externalDatabase.host is required when postgresql.enabled is false" .Values.externalDatabase.host -}}
{{- end -}}
{{- end }}

{{- define "backlog.db.port" -}}
{{- if .Values.postgresql.enabled -}}
{{- .Values.postgresql.service.port -}}
{{- else -}}
{{- .Values.externalDatabase.port -}}
{{- end -}}
{{- end }}

{{- define "backlog.db.name" -}}
{{- if .Values.postgresql.enabled -}}
{{- .Values.postgresql.auth.database -}}
{{- else -}}
{{- .Values.externalDatabase.database -}}
{{- end -}}
{{- end }}

{{- define "backlog.db.username" -}}
{{- if .Values.postgresql.enabled -}}
{{- .Values.postgresql.auth.username -}}
{{- else -}}
{{- .Values.externalDatabase.username -}}
{{- end -}}
{{- end }}

{{- define "backlog.db.existingSecret" -}}
{{- if .Values.postgresql.enabled -}}
{{- .Values.postgresql.auth.existingSecret -}}
{{- else -}}
{{- .Values.externalDatabase.existingSecret -}}
{{- end -}}
{{- end }}

{{- define "backlog.db.secretName" -}}
{{- $existing := include "backlog.db.existingSecret" . -}}
{{- if $existing -}}
{{- $existing -}}
{{- else -}}
{{- printf "%s-db" (include "backlog.fullname" .) -}}
{{- end -}}
{{- end }}

{{- define "backlog.db.passwordKey" -}}
{{- if .Values.postgresql.enabled -}}
{{- .Values.postgresql.auth.secretKeys.password -}}
{{- else -}}
{{- .Values.externalDatabase.secretKeys.password -}}
{{- end -}}
{{- end }}

{{- define "backlog.db.passwordValue" -}}
{{- if .Values.postgresql.enabled -}}
{{- .Values.postgresql.auth.password -}}
{{- else -}}
{{- .Values.externalDatabase.password -}}
{{- end -}}
{{- end }}

{{- define "backlog.db.createSecret" -}}
{{- if not (include "backlog.db.existingSecret" .) -}}true{{- end -}}
{{- end }}

{{/*
Effective migration execution mode (initContainer | hook).
*/}}
{{- define "backlog.migration.effectiveMode" -}}
{{- if eq .Values.migration.mode "auto" -}}
{{- if .Values.postgresql.enabled -}}initContainer{{- else -}}hook{{- end -}}
{{- else -}}
{{- .Values.migration.mode -}}
{{- end -}}
{{- end }}

{{/*
Resolved CORS_ORIGINS for the API server.
*/}}
{{- define "backlog.api.corsOrigins" -}}
{{- if .Values.api.corsOrigins -}}
{{- join "," .Values.api.corsOrigins -}}
{{- else if and .Values.gateway.enabled .Values.gateway.hostname -}}
{{- printf "%s://%s" .Values.gateway.scheme .Values.gateway.hostname -}}
{{- else -}}
http://localhost:8080
{{- end -}}
{{- end }}

{{/*
Resolved runtime BACKLOG_API_URI for the web client.
*/}}
{{- define "backlog.web.apiUrl" -}}
{{- if .Values.web.apiUrl -}}
{{- trimSuffix "/" .Values.web.apiUrl -}}
{{- else if and .Values.gateway.enabled (eq .Values.gateway.routingMode "subdomain") .Values.gateway.apiHostname -}}
{{- printf "%s://%s" .Values.gateway.scheme .Values.gateway.apiHostname -}}
{{- else if and .Values.gateway.enabled (eq .Values.gateway.routingMode "path") -}}
{{- trimSuffix "/" .Values.gateway.apiPathPrefix -}}
{{- else -}}
/api
{{- end -}}
{{- end }}
