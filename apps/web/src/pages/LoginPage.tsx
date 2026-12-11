import { useState } from "react";
import {
  Alert,
  Box,
  Button,
  Container,
  Grid,
  Group,
  Image,
  Paper,
  PasswordInput,
  Stack,
  Text,
  TextInput,
  Title,
} from "@mantine/core";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useQuery } from "@tanstack/react-query";
import {
  loginSchema,
  type AuthUser,
  type FeaturedBook,
  type LoginDto,
} from "@library-lms/shared";
import { ArrowRight, Lock, Mail } from "lucide-react";
import { useNavigate } from "react-router";
import { BookCover } from "../components/BookCover";
import { ApiError, apiFetch } from "../lib/api";
import { useAuth } from "../lib/auth-context";
import { useLibraryName } from "../lib/library";
import { homeForRole } from "../lib/roles";

export function LoginPage() {
  const navigate = useNavigate();
  const { refetchUser } = useAuth();
  const libraryName = useLibraryName();
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const featuredQuery = useQuery({
    queryKey: ["books", "featured"],
    queryFn: () => apiFetch<FeaturedBook[]>("/api/books/featured"),
  });

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginDto>({ resolver: zodResolver(loginSchema) });

  const onSubmit = async (values: LoginDto) => {
    setErrorMsg(null);
    try {
      const { user } = await apiFetch<{ user: AuthUser }>("/api/auth/login", {
        method: "POST",
        body: JSON.stringify(values),
      });
      await refetchUser();
      navigate(homeForRole(user.role));
    } catch (err) {
      setErrorMsg(
        err instanceof ApiError
          ? err.message
          : "Unable to sign in. Please try again.",
      );
    }
  };

  const books = featuredQuery.data ?? [];

  return (
    <Box
      mih="100vh"
      px="md"
      py="xl"
      style={{
        display: "flex",
        alignItems: "center",
        background:
          "radial-gradient(circle at 12% 12%, #d8ebe0 0%, transparent 42%), radial-gradient(circle at 88% 90%, #dbeafe 0%, transparent 40%), #f8fafc",
      }}
    >
      <Container size={1040} w="100%" p={0}>
        <Paper
          radius={24}
          style={{
            overflow: "hidden",
            boxShadow: "0 30px 60px -24px rgba(15, 23, 42, 0.35)",
          }}
        >
          <Grid gap={0}>
            {/* Green banner */}
            <Grid.Col
              span={{ base: 12, md: 6 }}
              visibleFrom="md"
              p="2.75rem"
              c="white"
              style={{
                background:
                  "radial-gradient(circle at 100% 0%, rgba(94, 168, 131, 0.35) 0%, transparent 45%), radial-gradient(circle at 0% 100%, rgba(251, 191, 36, 0.16) 0%, transparent 40%), linear-gradient(155deg, #0f172a 0%, #132e24 50%, #1e4d38 100%)",
                display: "flex",
                flexDirection: "column",
                justifyContent: "center",
              }}
            >
              <Stack align="center" gap="lg">
                <Image
                  src="/logo.png"
                  alt={libraryName}
                  w={168}
                  h={168}
                  style={{
                    filter: "drop-shadow(0 14px 24px rgba(0, 0, 0, 0.4))",
                  }}
                />
                <Title order={2} ta="center">
                  {libraryName}
                </Title>
                <Box w={56} h={3} bg="#fbbf24" style={{ borderRadius: 2 }} />

                {/* Featured covers, fanned out like books on a desk */}
                <Group
                  justify="center"
                  align="flex-end"
                  gap="xs"
                  wrap="nowrap"
                  mt="sm"
                >
                  {books.map((book, i) => {
                    const offset = i - (books.length - 1) / 2;
                    return (
                      <Box
                        key={book.isbn}
                        style={{
                          transform: `translateY(${Math.abs(offset) * 7}px) rotate(${offset * 4}deg)`,
                          filter:
                            "drop-shadow(0 10px 14px rgba(0, 0, 0, 0.45))",
                        }}
                      >
                        <BookCover isbn={book.isbn} title={book.title} />
                      </Box>
                    );
                  })}
                </Group>
              </Stack>
            </Grid.Col>

            <Grid.Col
              span={{ base: 12, md: 6 }}
              p={{ base: "lg", sm: "xl", md: "3.5rem" }}
              style={{
                display: "flex",
                flexDirection: "column",
                justifyContent: "center",
              }}
            >
              <Stack gap="lg">
                <Stack hiddenFrom="md" align="center" gap="xs">
                  <Image src="/logo.png" alt="" w={104} h={104} />
                  <Text fw={800} ta="center">
                    {libraryName}
                  </Text>
                </Stack>

                <div>
                  <Title order={2}>Sign In Portal</Title>
                  <Box
                    w={44}
                    h={4}
                    mt={8}
                    bg="buckram.6"
                    style={{ borderRadius: 2 }}
                  />
                </div>

                {errorMsg && (
                  <Alert color="red" title="Sign-in Failed">
                    {errorMsg}
                  </Alert>
                )}

                <form onSubmit={handleSubmit(onSubmit)} noValidate>
                  <Stack gap="md">
                    <TextInput
                      size="md"
                      label="Email Address"
                      placeholder="you@example.com"
                      leftSection={<Mail size={17} />}
                      error={errors.email?.message}
                      {...register("email")}
                    />
                    <PasswordInput
                      size="md"
                      label="Password"
                      placeholder="Your password"
                      leftSection={<Lock size={17} />}
                      error={errors.password?.message}
                      {...register("password")}
                    />
                    <Button
                      type="submit"
                      size="md"
                      mt="xs"
                      fullWidth
                      loading={isSubmitting}
                      rightSection={<ArrowRight size={18} />}
                      variant="gradient"
                      gradient={{
                        from: "buckram.6",
                        to: "buckram.8",
                        deg: 135,
                      }}
                    >
                      Sign in
                    </Button>
                  </Stack>
                </form>
              </Stack>
            </Grid.Col>
          </Grid>
        </Paper>
      </Container>
    </Box>
  );
}
