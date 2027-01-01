'use client';

import { Pagination } from "@mantine/core";
import { useRouter, useSearchParams } from "next/navigation";
import styles from "./Blogs.module.css";

export default function BlogPagination({ totalPages, currentPage, total, from, to }) {
  const router = useRouter();
  const searchParams = useSearchParams();

  const handlePageChange = (newPage) => {
    const params = new URLSearchParams(searchParams);
    params.set('page', newPage.toString());
    router.push(`/blogs?${params.toString()}`);
  };

  if (totalPages <= 1) return null;

  return (
    <div className={styles.paginationWrap}>
      <Pagination
        total={totalPages}
        value={currentPage}
        onChange={handlePageChange}
        size="md"
        radius="md"
        withEdges
        classNames={{
          root: styles.paginationRoot,
          control: styles.paginationControl,
        }}
      />
      {total > 0 && (
        <p className={styles.paginationInfo}>
          Showing {from} to {to} of {total} blogs
        </p>
      )}
    </div>
  );
}
