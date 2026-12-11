# Rolling Local has left the shared Ahara Auth0 tenant for the shared Cognito pool (cognito.tf).
# These blocks drop its former Auth0 applications and API from state without deleting them; the
# tenant and everything in it is deleted when Ahara retires Auth0. The provider stays configured
# until then because state still records these resource types on the first apply after the move.

data "aws_ssm_parameter" "auth0_domain" {
  name = "/ahara/auth0/domain"
}

data "aws_ssm_parameter" "auth0_client_id" {
  name = "/ahara/auth0/client-id"
}

data "aws_ssm_parameter" "auth0_client_secret" {
  name = "/ahara/auth0/client-secret"
}

provider "auth0" {
  domain        = nonsensitive(data.aws_ssm_parameter.auth0_domain.value)
  client_id     = nonsensitive(data.aws_ssm_parameter.auth0_client_id.value)
  client_secret = data.aws_ssm_parameter.auth0_client_secret.value
}

removed {
  from = auth0_client.operator
  lifecycle {
    destroy = false
  }
}

removed {
  from = auth0_client_credentials.operator
  lifecycle {
    destroy = false
  }
}

removed {
  from = auth0_connection_client.operator
  lifecycle {
    destroy = false
  }
}

removed {
  from = auth0_resource_server.operator
  lifecycle {
    destroy = false
  }
}

removed {
  from = auth0_client_grant.operator
  lifecycle {
    destroy = false
  }
}
